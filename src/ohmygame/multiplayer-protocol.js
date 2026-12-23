// WhiteTowerAI/ohmygame • Apache-2.0 • converted from TypeScript to ES2022 by scripts/ohmygame-sdk.mjs. See source.json and public/ohmygame-LICENSE.txt.
export function isPublishedMultiplayerManifest(value) {
    return (isRecord(value) &&
        Object.keys(value).length === 3 &&
        value.version === 1 &&
        value.runtime === "multiplayer-example" &&
        isMultiplayerManifestConfig(value.multiplayer));
}
const identifier = {
    type: "string",
    pattern: "^[A-Za-z0-9_-]{1,100}$",
};
/** The tick of realtime rules that choose none. The service reports each room's own tick when a player joins. */
export const DEFAULT_TICK_MS = 50;
/** The fastest and slowest tick realtime rules may choose, in milliseconds. */
export const TICK_MS_RANGE = { min: 20, max: 1000 };
/** The largest realtime input, in characters of its JSON. */
export const REALTIME_INPUT_MAX_LENGTH = 512;
/**
 * Sent with a matchmaking error when the service cannot open another room; quick play
 * retries it. Colyseus uses the code as the HTTP status, so it stays in that range.
 */
export const MULTIPLAYER_ROOM_LIMIT_CODE = 503;
/**
 * The newest room protocol this SDK speaks, sent as protocolVersion when it joins. Games
 * keep the client.js they were built with, so the service must keep speaking every
 * version a published game may send.
 */
export const MULTIPLAYER_PROTOCOL_VERSION = 1;
/**
 * The room protocols this service speaks. A new version raises max and keeps min, so
 * games built with an older SDK keep connecting; min rises only once no published game
 * still sends it.
 */
export const MULTIPLAYER_PROTOCOL_VERSIONS = { min: 1, max: MULTIPLAYER_PROTOCOL_VERSION };
/**
 * Sent with a matchmaking error when the service speaks none of the client's versions.
 * Colyseus uses the code as the HTTP status: 426 Upgrade Required.
 */
export const MULTIPLAYER_PROTOCOL_UNSUPPORTED_CODE = 426;
/**
 * The version a room speaks to a client: the newest both sides speak. The client sends
 * its newest as protocolVersion and, when it can still speak older ones, its oldest as
 * minProtocolVersion; clients before negotiation send only protocolVersion. Undefined
 * when they share none. The service reports the result as protocolVersion in "ready";
 * a service before negotiation sends none, and speaks version 1.
 */
export function negotiateProtocolVersion(options, supported = MULTIPLAYER_PROTOCOL_VERSIONS) {
    const newest = options.protocolVersion;
    const oldest = options.minProtocolVersion ?? newest;
    if (!Number.isInteger(newest) || !Number.isInteger(oldest) || oldest > newest)
        return undefined;
    const version = Math.min(newest, supported.max);
    return version >= Math.max(oldest, supported.min) ? version : undefined;
}
/** Why a client and service share no protocol version, for the error both show. */
export function describeProtocolMismatch(options, supported = MULTIPLAYER_PROTOCOL_VERSIONS) {
    const range = supported.min === supported.max ? `version ${supported.min}` : `versions ${supported.min} to ${supported.max}`;
    const sent = options.protocolVersion;
    if (!Number.isInteger(sent))
        return `The game sent no valid multiplayer protocol version; the service speaks ${range}.`;
    return sent < supported.min
        ? `This game speaks multiplayer protocol version ${String(sent)}, which the service no longer supports (it speaks ${range}). Update the game.`
        : `This game speaks multiplayer protocol version ${String(sent)}, which the service does not support yet (it speaks ${range}). Update the service.`;
}
export const MULTIPLAYER_MIN_CLIENTS = 2;
export const MULTIPLAYER_MAX_CLIENTS = 32;
/**
 * The adapterId of realtime deployments whose rules every player's browser runs alike
 * (lockstep): the service numbers frames of everyone's input and passes them on, and each
 * page steps the same rules with the same random numbers. docs/multiplayer.md describes it.
 */
export const LOCKSTEP_ADAPTER_ID = "lockstep";
/**
 * The adapterId of realtime deployments in which each player's page runs their own part
 * of the game and the service passes it on (owner): every player's state, shared data the
 * service changes one request at a time, and messages. docs/multiplayer.md describes it.
 */
export const OWNER_ADAPTER_ID = "owner";
/** The longest a player's state may be in an owner room, as JSON. */
export const OWNER_STATE_MAX_LENGTH = 4096;
/** The longest one shared value in an owner room, or one message in any room, may be as JSON. */
export const OWNER_VALUE_MAX_LENGTH = 1024;
/**
 * The most messages (emit) one player may send each second; the service drops the rest.
 * It stays well below the 10 messages a second after which a turn-based room closes a
 * connection, leaving room for commands.
 */
export const ROOM_MESSAGES_PER_SECOND = 5;
/** The most shared values an owner room keeps. */
export const OWNER_SHARED_MAX_KEYS = 256;
/** The most changes one shared request may make. */
export const OWNER_SHARED_MAX_CHANGES = 8;
export const MULTIPLAYER_MANIFEST_SCHEMA = {
    type: "object",
    additionalProperties: false,
    required: [
        "enabled",
        "mode",
        "gameId",
        "deploymentId",
        "protocolVersion",
        "serverUrl",
        "authPolicy",
        "roomPolicy",
        "maxClients",
        "reconnectSeconds",
        "adapterId",
    ],
    properties: {
        enabled: { const: true },
        mode: { enum: ["turn-based", "realtime"] },
        gameId: identifier,
        deploymentId: identifier,
        protocolVersion: { const: 1 },
        serverUrl: { type: "string", pattern: "^https://[^/?#@\\s]+/?$" },
        authPolicy: { enum: ["anonymous", "guest-or-account", "account-required"] },
        roomPolicy: { enum: ["invite-or-public", "public", "invite-only", "drop-in"] },
        maxClients: { type: "integer", minimum: MULTIPLAYER_MIN_CLIENTS, maximum: MULTIPLAYER_MAX_CLIENTS },
        reconnectSeconds: { type: "integer", minimum: 0, maximum: 3600 },
        adapterId: identifier,
        tickMs: { type: "integer", minimum: 20, maximum: 1000 },
    },
};
function matchesManifestSchema(schema, value) {
    if (!isRecord(value))
        return false;
    if (!schema.required.every((key) => Object.hasOwn(value, key)))
        return false;
    return Object.entries(value).every(([key, field]) => {
        if (!Object.hasOwn(schema.properties, key))
            return false;
        const rule = schema.properties[key];
        if ("const" in rule)
            return field === rule.const;
        if (rule.enum)
            return rule.enum.includes(field);
        if (rule.type === "string")
            return typeof field === "string" && (!rule.pattern || new RegExp(rule.pattern).test(field));
        return Number.isInteger(field) && field >= (rule.minimum ?? -Infinity) && field <= (rule.maximum ?? Infinity);
    });
}
export function isMultiplayerManifestConfig(value, options = {}) {
    const schema = options.allowLocalhost ? {
        ...MULTIPLAYER_MANIFEST_SCHEMA,
        properties: { ...MULTIPLAYER_MANIFEST_SCHEMA.properties, serverUrl: { type: "string" } },
    } : MULTIPLAYER_MANIFEST_SCHEMA;
    if (!matchesManifestSchema(schema, value))
        return false;
    const config = value;
    // A round in progress has no seat to give a turn-based latecomer.
    if (config.roomPolicy === "drop-in" && config.mode !== "realtime")
        return false;
    // Only lockstep and owner deployments name their tick, and they must: the service runs no rules.
    const ticks = config.adapterId === LOCKSTEP_ADAPTER_ID || config.adapterId === OWNER_ADAPTER_ID;
    if (ticks !== (config.tickMs !== undefined))
        return false;
    if (ticks && config.mode !== "realtime")
        return false;
    try {
        const url = new URL(value.serverUrl);
        return ((url.protocol === "https:" || (options.allowLocalhost === true && url.protocol === "http:" &&
            ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) &&
            !!url.hostname &&
            !url.username &&
            !url.password &&
            url.pathname === "/" &&
            !url.search &&
            !url.hash);
    }
    catch {
        return false;
    }
}
export function multiplayerRoomType(config) {
    return `ohmygame_${config.gameId.length}_${config.gameId}_${config.deploymentId}`;
}
export function sameMultiplayerConfig(left, right) {
    return Object.keys(MULTIPLAYER_MANIFEST_SCHEMA.properties).every((key) => left[key] === right[key]);
}
/** The most actions one player may have waiting for the next tick; more are refused. */
export const REALTIME_ACTIONS_PER_TICK = 8;
export function isTurnCommand(value) {
    if (!isRecord(value))
        return false;
    if (Object.keys(value).some((key) => !["commandId", "expectedSequence", "type", "payload"].includes(key)))
        return false;
    if (typeof value.commandId !== "string" ||
        !/^[A-Za-z0-9_-]{1,100}$/.test(value.commandId) ||
        !isSequence(value.expectedSequence))
        return false;
    if (!["start", "restart", "close", "kick", "action"].includes(String(value.type)))
        return false;
    if (value.type === "action")
        return isRecord(value.payload);
    if (value.type === "kick")
        return (isRecord(value.payload) &&
            Object.keys(value.payload).length === 1 &&
            typeof value.payload.playerId === "string" &&
            value.payload.playerId.length <= 100);
    return value.payload === undefined;
}
/** Plain JSON data: no functions, binary data, non-finite numbers or deep nesting. */
function isPlainJson(value, depth = 0) {
    if (value === null || typeof value === "string" || typeof value === "boolean")
        return true;
    if (typeof value === "number")
        return Number.isFinite(value);
    if (depth >= 4)
        return false;
    if (Array.isArray(value))
        return value.every((item) => isPlainJson(item, depth + 1));
    if (!isRecord(value))
        return false;
    const prototype = Object.getPrototypeOf(value);
    return (prototype === Object.prototype || prototype === null) &&
        Object.values(value).every((item) => isPlainJson(item, depth + 1));
}
/** An input as the game passes it to sendInput, before the SDK numbers it. */
export function isRealtimeInput(value) {
    return (isRecord(value) &&
        !Object.hasOwn(value, "inputId") &&
        isPlainJson(value) &&
        JSON.stringify(value).length <= REALTIME_INPUT_MAX_LENGTH);
}
/** An input message as it travels to the service: the game's input with the SDK's increasing inputId. */
/** An action as the game passes it to sendAction and as it travels to the service. */
export function isRealtimeAction(value) {
    return isRecord(value) && isPlainJson(value) && JSON.stringify(value).length <= REALTIME_INPUT_MAX_LENGTH;
}
export function isRealtimeInputMessage(value) {
    if (!isRecord(value) || !isSequence(value.inputId))
        return false;
    const { inputId: _inputId, ...input } = value;
    return isRealtimeInput(input);
}
export function isMultiplayerEvent(value) {
    return (isRecord(value) &&
        [
            "room.ready",
            "member.joined",
            "member.left",
            "state.updated",
            "turn.changed",
            "room.finished",
            "room.closed",
            "protocol.error",
        ].includes(String(value.type)) &&
        typeof value.roomId === "string" &&
        typeof value.deploymentId === "string" &&
        isSequence(value.sequence) &&
        isServerTime(value.serverTime) &&
        "payload" in value);
}
export function isTurnCommandResult(value) {
    return (isRecord(value) &&
        typeof value.commandId === "string" &&
        typeof value.accepted === "boolean" &&
        isSequence(value.sequence) &&
        (value.accepted
            ? value.error === undefined
            : isRecord(value.error) &&
                [
                    "invalid_command",
                    "not_your_turn",
                    "sequence_conflict",
                    "room_full",
                    "deployment_mismatch",
                    "protocol_mismatch",
                    "not_authorized",
                    "room_closed",
                    "rate_limited",
                ].includes(String(value.error.code)) &&
                typeof value.error.message === "string"));
}
export function isMultiplayerSnapshot(value) {
    if (!isRecord(value) ||
        typeof value.roomId !== "string" ||
        typeof value.gameId !== "string" ||
        typeof value.deploymentId !== "string" ||
        !["turn-based", "realtime"].includes(String(value.mode)) ||
        !isSequence(value.sequence) ||
        !isServerTime(value.serverTime) ||
        !isRecord(value.state) ||
        (value.acks !== undefined && !isAcks(value.acks)))
        return false;
    const state = value.state;
    return (["lobby", "playing", "finished", "closed"].includes(String(state.phase)) &&
        typeof state.ownerId === "string" &&
        typeof state.currentPlayerId === "string" &&
        typeof state.winnerPlayerId === "string" &&
        typeof state.turnDeadline === "number" &&
        Number.isFinite(state.turnDeadline) &&
        (state.game === undefined || isRecord(state.game)) &&
        Array.isArray(state.players) &&
        state.players.length <= 32 &&
        state.players.every((player) => isRecord(player) &&
            typeof player.playerId === "string" &&
            typeof player.displayName === "string" &&
            typeof player.connected === "boolean" &&
            typeof player.x === "number" &&
            Number.isFinite(player.x) &&
            typeof player.y === "number" &&
            Number.isFinite(player.y)));
}
export function normalizeDisplayName(value) {
    if (typeof value !== "string")
        return "Guest";
    return (value
        .replace(/[\u0000-\u001f\u007f]/g, "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 40) || "Guest");
}
export function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
export function isSequence(value) {
    return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
function isServerTime(value) {
    return typeof value === "string" && Number.isFinite(Date.parse(value));
}
export function isLockstepEarlyInput(value) {
    return isRecord(value) && isSequence(value.round) && typeof value.playerId === "string" && isSequence(value.inputId) &&
        isSequence(value.frame) && isRealtimeInput(value.input);
}
export function isLockstepInput(value) {
    return isRecord(value) && Object.keys(value).length === 3 && isSequence(value.inputId) && isSequence(value.frame) && isRealtimeInput(value.input);
}
export function isLockstepFrame(value) {
    return isRecord(value) && isSequence(value.round) && isSequence(value.frame) && isRecord(value.inputs) &&
        (value.actions === undefined || Array.isArray(value.actions)) && (value.events === undefined || Array.isArray(value.events)) &&
        (value.acks === undefined || isRecord(value.acks));
}
export function isLockstepSync(value) {
    return isRecord(value) && isSequence(value.round) && isSequence(value.tickMs) && isRecord(value.start) &&
        isRecord(value.start.state) && typeof value.start.startedAt === "number" && Array.isArray(value.frames) &&
        value.frames.every(isLockstepFrame) && (value.checkpoint === undefined || (isRecord(value.checkpoint) && isSequence(value.checkpoint.frame) && isRecord(value.checkpoint.state)));
}
export function isLockstepReport(value) {
    return isRecord(value) && isSequence(value.round) && isSequence(value.frame) && isRecord(value.state);
}
/** The most characters of JSON one p2p.signal may carry: a session description with its candidates. */
export const P2P_SIGNAL_MAX_LENGTH = 8192;
const isValue = (value, max = OWNER_VALUE_MAX_LENGTH) => isPlainJson(value) && JSON.stringify(value).length <= max;
export function isOwnerState(value) {
    return isRecord(value) && isValue(value, OWNER_STATE_MAX_LENGTH);
}
export function isOwnerPatch(value) {
    return isRecord(value) && Object.keys(value).every((key) => key === "set" || key === "delete" || key === "seq") &&
        (value.seq === undefined || isSequence(value.seq)) &&
        (value.set === undefined || isOwnerState(value.set)) &&
        (value.delete === undefined || (Array.isArray(value.delete) && value.delete.length <= 64 && value.delete.every((key) => typeof key === "string")));
}
export function isOwnerSharedChange(value) {
    return isRecord(value) && typeof value.key === "string" && value.key.length >= 1 && value.key.length <= 100 &&
        Object.keys(value).every((key) => ["key", "value", "expect", "expectAbsent"].includes(key)) &&
        (value.value === undefined || isValue(value.value)) && (value.expect === undefined || isValue(value.expect)) &&
        (value.expectAbsent === undefined || value.expectAbsent === true);
}
export function isOwnerMessage(value) {
    return isRecord(value) && isValue(value);
}
const isMessageId = (value) => typeof value === "string" && /^[A-Za-z0-9_.:-]{1,40}$/.test(value);
export function isOwnerEmit(value) {
    return isRecord(value) && Object.keys(value).length === 2 && isMessageId(value.id) && isOwnerMessage(value.message);
}
export function isOwnerMessageEvent(value) {
    return isRecord(value) && typeof value.from === "string" && isMessageId(value.id) && isOwnerMessage(value.message);
}
export function isP2PSignal(value) {
    return isRecord(value) && typeof value.to === "string" && value.to.length <= 100 && isRecord(value.data) &&
        isPlainJson(value.data) && JSON.stringify(value.data).length <= P2P_SIGNAL_MAX_LENGTH;
}
export function isOwnerFrame(value) {
    return isRecord(value) && isSequence(value.round) && (value.players === undefined || isRecord(value.players)) &&
        (value.left === undefined || Array.isArray(value.left));
}
export function isOwnerSync(value) {
    return isRecord(value) && isSequence(value.round) && isRecord(value.players) && isRecord(value.shared);
}
export function isOwnerSharedUpdate(value) {
    return isRecord(value) && isSequence(value.round) && typeof value.by === "string" && Array.isArray(value.changes);
}
/**
 * Plain JSON equality, as JSON.stringify would see it (keys holding undefined count as
 * absent), without building either string: the service compares a shared value with what a
 * change expects, and a realtime room's whole state with the last one every tick.
 */
export function sameJson(left, right) {
    if (left === right)
        return true;
    if (Array.isArray(left) || Array.isArray(right)) {
        if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length)
            return false;
        for (let index = 0; index < left.length; index++)
            if (!sameJson(left[index], right[index]))
                return false;
        return true;
    }
    if (!isRecord(left) || !isRecord(right))
        return false;
    let keys = 0;
    for (const key in left) {
        if (left[key] === undefined)
            continue;
        keys++;
        if (!Object.hasOwn(right, key) || !sameJson(left[key], right[key]))
            return false;
    }
    for (const key in right)
        if (right[key] !== undefined)
            keys--;
    return keys === 0;
}
function isAcks(value) {
    return Array.isArray(value) && value.every((ack) => Number.isInteger(ack) && ack >= -1);
}
export function isSnapshotDelta(value) {
    return (isRecord(value) &&
        typeof value.roomId === "string" &&
        isSequence(value.sequence) &&
        isSequence(value.base) &&
        isServerTime(value.serverTime) &&
        (value.acks === undefined || isAcks(value.acks)) &&
        Array.isArray(value.changes) &&
        value.changes.every((change) => Array.isArray(change) &&
            (change.length === 1 || change.length === 2) &&
            Array.isArray(change[0]) &&
            change[0].every((key) => typeof key === "string" || (typeof key === "number" && Number.isInteger(key) && key >= 0))));
}
/**
 * The changes that turn one JSON state into another, as JSON sees them. Records are compared
 * key by key and same-length arrays index by index, such as a room's seats. An array whose
 * length changed is sent whole, and so is one whose item changes would be longer than it,
 * such as a snake's body moving one cell.
 */
export function stateChanges(before, after) {
    const changes = [];
    collectChanges(before, after, [], changes);
    return changes;
}
/** `path` is a stack the walk pushes keys onto and pops; a change copies it. */
function collectChanges(before, after, path, changes) {
    if (before === after)
        return;
    if (isRecord(before) && isRecord(after)) {
        for (const key in after) {
            const value = after[key];
            if (value === undefined)
                continue;
            path.push(key);
            if (before[key] === undefined || !Object.hasOwn(before, key))
                changes.push([[...path], value]);
            else
                collectChanges(before[key], value, path, changes);
            path.pop();
        }
        for (const key in before)
            if (before[key] !== undefined && (after[key] === undefined || !Object.hasOwn(after, key)))
                changes.push([[...path, key]]);
        return;
    }
    if (Array.isArray(before) && Array.isArray(after) && before.length === after.length) {
        const items = [];
        for (let index = 0; index < after.length; index++) {
            path.push(index);
            collectChanges(before[index], after[index], path, items);
            path.pop();
        }
        // Whichever is smaller: the items' changes, or the array whole.
        if (items.length > 1 && JSON.stringify(after).length < JSON.stringify(items).length)
            changes.push([[...path], after]);
        else
            for (const item of items)
                changes.push(item);
        return;
    }
    if (!sameJson(before, after))
        changes.push([[...path], after]);
}
/**
 * The state with the changes applied. Only the objects along a changed path are copied; the
 * rest is shared with `state`, which is left as it was.
 */
export function applyStateChanges(state, changes) {
    const copied = new WeakSet();
    let root = state;
    for (const change of changes) {
        const [path] = change;
        if (path.length === 0) {
            root = change.length === 2 ? change[1] : undefined;
            continue;
        }
        root = changeAt(root, path, 0, change, copied);
    }
    return root;
}
function changeAt(node, path, depth, change, copied) {
    const key = path[depth];
    const container = Array.isArray(node) ? (copied.has(node) ? node : [...node])
        : isRecord(node) ? (copied.has(node) ? node : { ...node })
            : typeof key === "number" ? [] : {};
    copied.add(container);
    const last = depth === path.length - 1;
    const value = last ? change[1] : changeAt(container[key], path, depth + 1, change, copied);
    if (last && change.length === 1) {
        if (Array.isArray(container) && typeof key === "number")
            container.splice(key, 1);
        else
            delete container[key];
    }
    else if (key === "__proto__")
        Object.defineProperty(container, key, { value, writable: true, enumerable: true, configurable: true });
    else
        container[key] = value;
    return container;
}
