// WhiteTowerAI/ohmygame • Apache-2.0 • converted from TypeScript to ES2022 by scripts/ohmygame-sdk.mjs. See source.json and public/ohmygame-LICENSE.txt.
/**
 * Game rules as plain functions: turn-based rules with defineGame, realtime rules with
 * defineRealtimeGame. The service runs them; clients only send a move or their input.
 * Everything here is free of dependencies so a game's rules file can import it on the
 * service and its page can import the types.
 */
/** Checks the shape of the rules and returns them unchanged, with their types inferred. */
export function defineGame(definition) {
    return definition;
}
/** Checks the shape of realtime rules and returns them unchanged, with their types inferred. */
export function defineRealtimeGame(definition) {
    return definition;
}
/** Whether rules are realtime rules from defineRealtimeGame. */
export function isRealtimeGameDefinition(value) {
    return typeof value === "object" && value !== null && typeof value.tick === "function";
}
