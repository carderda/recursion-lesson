# Runs the learner's fib and records every call. The learner never sees this file.
import json
import traceback

KEEP = 2000  # calls to record in full; the count keeps going


def record(source, n):
    space = {}
    exec(compile(source, "<lesson>", "exec"), space)
    fib, cache = space["fib"], space["cache"]
    calls, stack, count = [], [], 0

    def recorded_fib(n):
        nonlocal count
        saved = len(space["cache"]) if isinstance(space.get("cache"), dict) else 0
        index = count
        count += 1
        if index < KEEP:
            calls.append([n, len(stack) + 1, saved, stack[-1] if stack else -1])
        stack.append(index)
        try:
            return fib(n)
        finally:
            stack.pop()

    # fib looks itself up by name each time it recurses, so every inner call comes through here too.
    space["fib"] = recorded_fib
    value = recorded_fib(n)
    # True when the learner's lines make their own cache instead of using the one above fib.
    remade = "cache" in getattr(getattr(fib, "__code__", None), "co_varnames", ()) or space.get("cache") is not cache
    return {"n": n, "remade": remade, "value": value if type(value) is int else None, "shown": repr(value)[:40], "count": count, "calls": calls}


def run_lesson(source, lines_above):
    try:
        return json.dumps({"ok": True, "runs": [record(source, 5), record(source, 6)]})
    except BaseException as e:
        line = None
        if isinstance(e, SyntaxError):
            line = e.lineno
        else:
            for frame in traceback.extract_tb(e.__traceback__):
                if frame.filename == "<lesson>":
                    line = frame.lineno
        if line is not None:
            line = max(1, line - lines_above)
        return json.dumps({"ok": False, "type": type(e).__name__, "message": str(getattr(e, "msg", e))[:200], "line": line})
