// WhiteTowerAI/ohmygame • Apache-2.0 • converted from TypeScript to ES2022 by scripts/ohmygame-sdk.mjs. See source.json and public/ohmygame-LICENSE.txt.
import { runHostRequest } from "./host.js";
import { compileGame, tickMsOf } from "./rules.js";
/** How long a finished drop-in round shows its result before the room starts another, as on the service. */
export const SIMULATED_ROUND_RESTART_MS = 3000;
/**
 * A room playing the rules. Every method that the rules or the room refuse throws an Error
 * with the message the player would get, and leaves the room as it was.
 */
export class SimulatedRoom {
    adapter;
    realtime;
    tickMs;
    dropIn;
    maxClients;
    seed;
    clock;
    current;
    inputs = new Map();
    actions = [];
    commands = 0;
    /** When the last round finished, for a drop-in room's restart. */
    finishedAt;
    /** Time advanced toward the next realtime tick. */
    pending = 0;
    constructor(rules, options) {
        this.clock = options.now ?? 0;
        this.adapter = compileGame(rules, { clock: () => this.clock });
        this.realtime = this.adapter.mode === "realtime";
        this.tickMs = tickMsOf(this.adapter);
        this.dropIn = options.dropIn ?? false;
        this.maxClients = options.maxClients ?? this.adapter.players.max;
        this.seed = options.seed ?? 1;
        if (!Number.isInteger(this.seed))
            throw new Error("seed must be a whole number.");
        if (!Number.isInteger(this.maxClients) || this.maxClients < 1 || this.maxClients > this.adapter.players.max)
            throw new Error(`maxClients must be a whole number from 1 to the rules' ${this.adapter.players.max} players.`);
        if (!options.players.length)
            throw new Error("A room needs at least one player.");
        this.current = this.adapter.initialState();
        for (const playerId of options.players)
            this.join(playerId);
    }
    /** The game as the rules keep it, unfiltered: G. */
    get game() {
        return this.current.game === undefined ? undefined : structuredClone(this.current.game);
    }
    /** The whole room state players receive, without any player's view applied. */
    get state() {
        const state = structuredClone(this.current);
        delete state.seed;
        return state;
    }
    get phase() {
        return this.current.phase;
    }
    /** The player whose turn it is, in turn-based rules. */
    get currentPlayer() {
        return this.current.currentPlayerId;
    }
    get owner() {
        return this.current.ownerId;
    }
    /** The winners of the finished match; empty for a draw or while it plays. */
    get winners() {
        if (this.current.winnerPlayerIds)
            return [...this.current.winnerPlayerIds];
        return this.current.winnerPlayerId ? [this.current.winnerPlayerId] : [];
    }
    /** Seated players in join order, connected or not. */
    get players() {
        return this.current.players.map((player) => player.playerId);
    }
    get connected() {
        return this.current.players.filter((player) => player.connected).map((player) => player.playerId);
    }
    /** The room's clock in milliseconds. */
    get now() {
        return this.clock;
    }
    /** What one player receives of the game: their playerView, or G without one. undefined is a spectator. */
    view(playerId) {
        const shown = this.adapter.viewFor ? this.adapter.viewFor(this.current, playerId) : this.current;
        return shown.game === undefined ? undefined : structuredClone(shown.game);
    }
    /** The owner starts the match. A drop-in room starts its rounds by itself. */
    start(by = this.current.ownerId) {
        return this.command(by, { type: "start" });
    }
    /** The owner starts another match once one has finished. */
    restart(by = this.current.ownerId) {
        return this.command(by, { type: "restart" });
    }
    /** The owner removes a player. */
    kick(by, playerId) {
        return this.command(by, { type: "kick", payload: { playerId } });
    }
    /** A player makes a move of turn-based rules, as client.moves[name](args) sends it. */
    move(playerId, name, args = {}) {
        if (this.realtime)
            throw new Error("Realtime rules take input and actions, not moves.");
        return this.command(playerId, { type: "action", payload: { ...args, action: name } });
    }
    /** A player's latest input to realtime rules, as client.sendInput sends it. It counts until they miss five ticks. */
    input(playerId, value) {
        this.requireRealtime("input");
        this.requireConnected(playerId);
        this.adapter.validateInput?.(value, playerId);
        this.inputs.set(playerId, { input: structuredClone(value), at: this.clock });
        return this;
    }
    /** A one-off action to realtime rules, as client.sendAction sends it; the next tick reads it once. */
    action(playerId, value) {
        this.requireRealtime("actions");
        this.requireConnected(playerId);
        if (!this.adapter.validateAction)
            throw new Error("This game takes no actions.");
        this.adapter.validateAction(value, playerId);
        this.actions.push({ playerId, action: structuredClone(value) });
        return this;
    }
    /** Runs realtime rules for this many ticks, moving the clock one tick each. */
    tick(count = 1) {
        this.requireRealtime("ticks");
        if (!Number.isInteger(count) || count < 0)
            throw new Error("tick takes a whole number of ticks.");
        for (let index = 0; index < count; index++) {
            this.clock += this.tickMs;
            this.step();
            this.restartRound();
        }
        return this;
    }
    /**
     * Moves the clock: turn-based rules time out each turn whose deadline passes, realtime
     * rules tick as often as fit, and a finished drop-in round restarts after its pause.
     */
    advance(ms) {
        if (!Number.isFinite(ms) || ms < 0)
            throw new Error("advance takes milliseconds of zero or more.");
        if (this.realtime) {
            this.pending += ms;
            const ticks = Math.floor(this.pending / this.tickMs);
            this.pending -= ticks * this.tickMs;
            this.tick(ticks);
            this.clock += this.pending;
            this.pending = 0;
            this.restartRound();
            return this;
        }
        const end = this.clock + ms;
        while (this.current.phase === "playing" && this.current.turnDeadline <= end) {
            this.clock = Math.max(this.clock, this.current.turnDeadline);
            this.apply({ kind: "timeout" });
        }
        this.clock = end;
        this.restartRound();
        return this;
    }
    /** A player takes a seat, or reconnects to theirs. */
    join(playerId) {
        if (!playerId)
            throw new Error("A player needs an ID.");
        const seated = this.current.players.find((player) => player.playerId === playerId);
        if (seated) {
            seated.connected = true;
            return this;
        }
        if (this.current.players.length >= this.maxClients)
            throw new Error("The room is full.");
        if (this.current.phase !== "lobby" && !this.dropIn)
            throw new Error("This game has already started.");
        const state = structuredClone(this.current);
        state.players.push({ playerId, displayName: playerId, connected: true, x: 5 + (state.players.length * 80) / this.maxClients, y: 5 });
        if (!state.ownerId && !this.dropIn)
            state.ownerId = playerId;
        this.current = state;
        if (state.phase === "playing")
            this.apply({ kind: "join", playerId });
        if (this.dropIn && this.current.phase === "lobby" && this.enoughPlayers())
            this.startRound();
        return this;
    }
    /**
     * A player's connection closes. Before a match, and in a drop-in room, they give up
     * their seat; during a match their seat waits for them, and turn timeouts skip them.
     */
    leave(playerId) {
        const seated = this.current.players.find((player) => player.playerId === playerId);
        if (!seated)
            throw new Error(`${playerId} is not in the room.`);
        this.inputs.delete(playerId);
        let state = structuredClone(this.current);
        state.players.find((player) => player.playerId === playerId).connected = false;
        if (state.phase === "lobby" || this.dropIn) {
            state.players = state.players.filter((player) => player.playerId !== playerId);
            if (state.ownerId === playerId)
                state.ownerId = state.players[0]?.playerId ?? "";
            if (!state.players.length)
                state.phase = "closed";
            else if (state.phase === "playing") {
                this.current = state;
                this.apply({ kind: "leave", playerId });
                state = this.current;
                if (this.dropIn && state.phase === "playing" && !this.enoughPlayers())
                    state = { ...state, phase: "lobby" };
            }
        }
        this.current = state;
        return this;
    }
    command(playerId, command) {
        this.requireConnected(playerId);
        const before = this.current;
        const full = { commandId: `simulated-${++this.commands}`, expectedSequence: 0, ...command };
        // The room sets the round's seed, so the rules' random numbers repeat run after run.
        if (command.type === "start" || command.type === "restart")
            this.current = { ...this.current, seed: this.seed };
        try {
            this.apply({ kind: "command", playerId, command: full });
        }
        catch (cause) {
            this.current = before;
            throw cause;
        }
        if (command.type === "start" || command.type === "restart")
            this.roundBegan();
        return this;
    }
    apply(request) {
        const reply = runHostRequest(this.adapter, { requestId: "simulated", state: this.current, now: this.clock, ...request }, false);
        if (reply.error !== undefined || !reply.state)
            throw new Error(reply.error ?? "The rules refused the request.");
        this.current = reply.state;
        this.noteFinish();
    }
    step() {
        if (this.current.phase !== "playing" || !this.adapter.step)
            return;
        // An input counts until the player has missed five ticks, as on the service.
        const lifetime = Math.max(250, 5 * this.tickMs);
        for (const [playerId, held] of this.inputs)
            if (this.clock - held.at > lifetime)
                this.inputs.delete(playerId);
        const actions = this.actions;
        this.actions = [];
        this.current = this.adapter.step(this.current, this.inputs, this.clock, this.tickMs / 1000, actions);
        this.noteFinish();
    }
    startRound(finished) {
        const state = { ...structuredClone(this.current), phase: "playing", winnerPlayerId: "", currentPlayerId: "", seed: this.seed };
        delete state.winnerPlayerIds;
        this.current = state;
        this.apply({ kind: "round", ...(finished ? { finished } : {}) });
        this.roundBegan();
    }
    /** Every round starts clean: no input or action carries over. */
    roundBegan() {
        this.inputs.clear();
        this.actions = [];
        this.finishedAt = undefined;
    }
    noteFinish() {
        if (this.current.phase === "finished")
            this.finishedAt ??= this.clock;
    }
    restartRound() {
        if (!this.dropIn || this.current.phase !== "finished" || this.finishedAt === undefined)
            return;
        if (this.clock - this.finishedAt < SIMULATED_ROUND_RESTART_MS)
            return;
        if (this.enoughPlayers())
            this.startRound(structuredClone(this.current));
        else {
            this.current = { ...this.current, phase: "lobby" };
            this.finishedAt = undefined;
        }
    }
    enoughPlayers() {
        return this.connected.length >= this.adapter.players.min;
    }
    requireConnected(playerId) {
        const seated = this.current.players.find((player) => player.playerId === playerId);
        if (!seated)
            throw new Error(`${playerId} is not in the room.`);
        if (!seated.connected)
            throw new Error(`${playerId} is not connected.`);
    }
    requireRealtime(what) {
        if (!this.realtime)
            throw new Error(`Turn-based rules take moves, not ${what}.`);
    }
}
const REGISTRY_KEY = "__OHMYGAME_RULES_TESTS__";
/** Runs tests one after another; a failure does not stop the rest. */
export async function runRulesTests(tests, onStart) {
    const results = [];
    for (const { name, run } of tests) {
        onStart?.(name);
        const started = Date.now();
        try {
            await run();
            results.push({ name, ok: true, ms: Date.now() - started });
        }
        catch (cause) {
            results.push({ name, ok: false, error: cause instanceof Error ? cause.message : String(cause), ms: Date.now() - started });
        }
    }
    return results;
}
let ownTests;
/**
 * A test of the rules: throw, for example with node:assert, to fail it. OhMyGame's
 * multiplayer_rules_test runs a game's server/rules.test.ts this way; under plain Node the
 * file's tests run by themselves once it has loaded, and a failure sets the exit code.
 */
export function test(name, run) {
    if (!name || typeof run !== "function")
        throw new Error("test takes a name and a function.");
    const registry = globalThis[REGISTRY_KEY];
    if (registry) {
        registry.tests.push({ name, run });
        return;
    }
    if (!ownTests) {
        ownTests = [];
        const tests = ownTests;
        setTimeout(() => {
            void runRulesTests(tests).then((results) => {
                for (const result of results)
                    console.log(`${result.ok ? "ok" : "FAILED"} - ${result.name}${result.error ? `\n  ${result.error}` : ""}`);
                const failed = results.filter((result) => !result.ok).length;
                console.log(`${results.length - failed} passed, ${failed} failed`);
                const scope = globalThis;
                if (failed && scope.process)
                    scope.process.exitCode = 1;
            });
        }, 0);
    }
    ownTests.push({ name, run });
}
export function simulateRoom(rules, options) {
    return new SimulatedRoom(rules, options);
}
