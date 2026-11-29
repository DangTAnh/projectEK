"""Hồi quy transport cho server/main.py + server/rooms.py (không sửa test cũ)."""

import asyncio
import time
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from server.engine import Game, GameError
from server.main import app
from server.rooms import MANAGER, Room, RoomFullError, SessionError

client = TestClient(app)


class StubSocket:
    def __init__(self, fail_send=False):
        self.sent = []
        self.closed = []
        self.fail_send = fail_send

    async def send_json(self, payload):
        if self.fail_send:
            raise RuntimeError("dead socket")
        self.sent.append(payload)

    async def close(self, code=1000):
        self.closed.append(code)


def _recv_state(ws, limit=50):
    for _ in range(limit):
        msg = ws.receive_json()
        if msg.get("type") == "state":
            return msg["view"]
    raise AssertionError("không nhận được state")


def test_fresh_join_ignores_client_supplied_token():
    room = Room("FIX1")
    issued = room.register("An", StubSocket(), "attacker-chosen-token")
    assert issued != "attacker-chosen-token"
    assert room.sessions["An"] == issued


def test_token_owner_reclaims_same_token():
    room = Room("FIX2")
    ws = StubSocket()
    token = room.register("An", ws)
    assert room.leave("An", ws) is True
    assert room.register("An", StubSocket(), token) == token


def test_disconnected_name_reclaimable_by_name():
    room = Room("FIX3")
    ws = StubSocket()
    old = room.register("An", ws)
    assert room.leave("An", ws) is True
    new = room.register("An", StubSocket())
    assert new and new != old
    assert room.conns["An"] is not ws


def test_whitespace_name_matches_existing_session():
    room = Room("FIX4")
    ws = StubSocket()
    token = room.register("An", ws)
    assert token
    assert room.leave("  An  ", ws) is True
    assert "An" not in room.conns
    token2 = room.register("An", ws)
    with pytest.raises(SessionError):
        room.register(" An ", StubSocket())
    room._require_sender(" An ", ws, token2)


def test_register_enforces_capacity():
    room = Room("FIX5")
    for i in range(9):
        room.register(f"P{i}", StubSocket())
    with pytest.raises(RoomFullError):
        room.register("Late", StubSocket())
    assert "Late" not in room.conns
    assert issubclass(RoomFullError, SessionError)


def test_failed_broadcast_clears_ghost_vote():
    room = Room("FIX6")
    room.register("An", StubSocket())
    room.register("Binh", StubSocket(fail_send=True))
    room.votes = {"An": "original", "Binh": "original"}
    asyncio.run(room.push_all())
    assert "Binh" not in room.conns
    assert room.votes == {"An": "original"}


def test_start_build_failure_keeps_lobby(monkeypatch):
    room = Room("FIX7")
    room.register("An", StubSocket())
    room.register("Binh", StubSocket())
    room.votes = {"An": "original", "Binh": "original"}

    def boom(self):
        raise GameError("chia bài lỗi")

    monkeypatch.setattr(Game, "start", boom)
    with pytest.raises(GameError):
        asyncio.run(room.start_game())
    assert room.game is None
    assert room.votes == {"An": "original", "Binh": "original"}


def test_empty_desk_list_rejected(monkeypatch):
    room = Room("FIX8")
    room.register("An", StubSocket())
    room.register("Binh", StubSocket())
    monkeypatch.setattr("server.rooms.available_desks", lambda: [])
    with pytest.raises(GameError):
        asyncio.run(room.start_game())
    assert room.game is None


def test_nope_timer_clears_task_reference():
    room = Room("FIX9")
    game = SimpleNamespace(nope=None, nope_deadline=time.time())
    room.game = game

    async def go():
        room._nope_task = asyncio.current_task()
        await room._nope_timer(game)

    asyncio.run(go())
    assert room._nope_task is None


def test_blank_name_rejected_over_ws():
    code = MANAGER.create()
    with client.websocket_connect("/ws/%s?name=%%20%%20" % code) as ws:
        assert ws.receive_json()["type"] == "error"


def test_full_room_rejected_over_ws():
    code = MANAGER.create()
    room = MANAGER.get(code)
    for i in range(9):
        room.register(f"P{i}", StubSocket())
    with client.websocket_connect(f"/ws/{code}?name=Late") as ws:
        msg = ws.receive_json()
        assert msg["type"] == "error"
        assert "đầy" in msg["message"]


def test_disconnect_broadcasts_roster_to_remaining():
    code = MANAGER.create()
    with client.websocket_connect(f"/ws/{code}?name=An") as a:
        _recv_state(a)
        with client.websocket_connect(f"/ws/{code}?name=Binh") as b:
            _recv_state(b)
            _recv_state(a)
        view = _recv_state(a)
        assert [p["name"] for p in view["players"]] == ["An"]


def test_card_catalog_enriched_and_cached():
    from server.engine.cards import CARD_META, GODCAT_BANNED
    from server.main import _card_catalog

    first = _card_catalog()
    second = _card_catalog()
    assert first is second
    assert len(first) == len(CARD_META)
    skip = first["skip"]
    assert skip["type"] == "skip"
    assert skip["category"] == "action"
    assert skip["description"]
    assert skip["godcat_banned"] is False
    assert isinstance(skip["variants"], list) and 0 in skip["variants"]
    assert skip["image"].endswith(".jpg")
    for banned in GODCAT_BANNED:
        assert first[banned]["godcat_banned"] is True


def test_rest_health_room_lookup_and_enriched_cards():
    health = client.get("/api/health")
    assert health.status_code == 200
    body = health.json()
    assert body["status"] == "ok" and isinstance(body["rooms"], int)

    missing = client.get("/api/rooms/ZZZZ")
    assert missing.status_code == 404
    assert missing.json()["code"] == "ROOM_NOT_FOUND"

    code = client.post("/api/rooms").json()["code"]
    found = client.get(f"/api/rooms/{code}")
    assert found.status_code == 200
    info = found.json()
    assert info["code"] == code
    assert info["player_count"] == 0
    assert info["max_players"] == 9
    assert info["started"] is False
    assert info["phase"] == "lobby"

    cards = client.get("/api/cards").json()
    assert cards["godcat"]["godcat_banned"] is True
    assert cards["skip"]["description"]
    assert isinstance(cards["skip"]["variants"], list)


def test_create_room_rate_limiter_unit():
    from server.main import CREATE_ROOM_RATE_LIMIT, _check_create_rate_limit, _create_room_hits

    ip = "198.51.100.77"
    _create_room_hits.pop(ip, None)
    try:
        t0 = 1000.0
        for _ in range(CREATE_ROOM_RATE_LIMIT):
            assert _check_create_rate_limit(ip, now=t0) is True
        assert _check_create_rate_limit(ip, now=t0 + 1.0) is False
        # sau khi cửa sổ trôi qua -> cho phép lại
        assert _check_create_rate_limit(ip, now=t0 + 61.0) is True
    finally:
        _create_room_hits.pop(ip, None)


def test_departed_lobby_player_cannot_bypass_capacity():
    room = Room("CAP1")
    ws_first = StubSocket()
    token = room.register("First", ws_first)
    assert room.leave("First", ws_first) is True
    for i in range(9):
        room.register(f"P{i}", StubSocket())
    with pytest.raises(RoomFullError) as exc_info:
        room.register("First", StubSocket(), token)
    assert exc_info.value.code == "ROOM_FULL"


def test_lobby_leave_clear_session_and_expiry():
    from server.rooms import LOBBY_SESSION_TTL_SECONDS

    room = Room("SES1")
    ws_a = StubSocket()
    ws_b = StubSocket()
    room.register("An", ws_a)
    room.register("Binh", ws_b)
    assert room.leave("An", ws_a, clear_session=True) is True
    assert "An" not in room.sessions

    assert room.leave("Binh", ws_b) is True
    assert "Binh" in room.sessions
    room._prune_lobby_sessions(now=time.time() + LOBBY_SESSION_TTL_SECONDS + 5)
    assert "Binh" not in room.sessions


def test_active_game_player_rejoin_and_active_hijack_rejected():
    room = Room("ACT1")
    ws_a = StubSocket()
    ws_b = StubSocket()
    tok_a = room.register("An", ws_a)
    room.register("Binh", ws_b)
    room.game = Game(["An", "Binh"])
    room.game.start()

    # Ghế đang online thì vẫn chặn chiếm kết nối khi thiếu token
    with pytest.raises(SessionError) as exc_info:
        room.register("An", StubSocket())
    assert exc_info.value.code == "NAME_TAKEN"

    # Issue #17: người chơi trong ván bị mất kết nối (mất sessionStorage) vẫn nối lại được
    assert room.leave("An", ws_a) is True
    tok_a2 = room.register("An", StubSocket())
    assert tok_a2 and tok_a2 != tok_a

    # Chủ token hiện tại vẫn kết nối lại giữ nguyên token
    ws_a3 = StubSocket()
    assert room.leave("An", room.conns["An"]) is True
    assert room.register("An", ws_a3, tok_a2) == tok_a2


def test_prune_cancels_nope_timer_and_uses_empty_lobby_ttl():
    from server.rooms import EMPTY_LOBBY_TTL_SECONDS, RoomManager

    class FakeTask:
        def __init__(self):
            self.cancelled = False

        def cancel(self):
            self.cancelled = True

    mgr = RoomManager()
    room = Room("PRN1")
    fake = FakeTask()
    room._nope_task = fake
    room.last_active = 1000.0
    mgr.rooms["PRN1"] = room

    mgr.prune(now=1000.0 + EMPTY_LOBBY_TTL_SECONDS - 10)
    assert "PRN1" in mgr.rooms
    assert fake.cancelled is False

    mgr.prune(now=1000.0 + EMPTY_LOBBY_TTL_SECONDS + 1)
    assert "PRN1" not in mgr.rooms
    assert fake.cancelled is True
    assert room._nope_task is None


def test_view_injects_connected_and_nope_timing():
    room = Room("VW1")
    ws_a = StubSocket()
    ws_b = StubSocket()
    room.register("An", ws_a)
    room.register("Binh", ws_b)

    lobby_view = room._view_for("An")
    assert all(p["connected"] is True for p in lobby_view["players"])
    assert lobby_view["you"]["hand_count"] == 0

    room.game = Game(["An", "Binh"])
    room.game.start()
    room.leave("Binh", ws_b)
    room.game.nope = {
        "actor": "An",
        "card": room.game.players["An"].hand[0],
        "stack": [],
        "responded": set(),
        "effect": lambda: None,
    }
    room.game.nope_deadline = time.time() + 4.5
    view = room._view_for("An")
    by_name = {p["name"]: p for p in view["players"]}
    assert by_name["An"]["connected"] is True
    assert by_name["Binh"]["connected"] is False
    nw = view["nope_window"]
    assert isinstance(nw["server_now_ms"], int)
    assert 0 <= nw["remaining_ms"] <= 5000


def test_rematch_and_return_lobby_flows():
    room = Room("REM1")
    ws_a = StubSocket()
    ws_b = StubSocket()
    tok_a = room.register("An", ws_a)
    tok_b = room.register("Binh", ws_b)

    async def flow():
        await room.handle("An", {"action": "vote_desk", "desk": "original"}, ws_a, tok_a)
        await room.handle("Binh", {"action": "toggle_ready"}, ws_b, tok_b)
        await room.handle("An", {"action": "start"}, ws_a, tok_a)
        first_game = room.game
        assert first_game is not None

        with pytest.raises(GameError):
            await room.handle("An", {"action": "rematch"}, ws_a, tok_a)
        with pytest.raises(GameError):
            await room.handle("An", {"action": "return_lobby"}, ws_a, tok_a)

        first_game.phase = "ended"
        first_game.winner = "An"
        await room.handle("An", {"action": "rematch"}, ws_a, tok_a)
        assert room.game is not first_game
        assert room.game.phase == "playing"
        assert room.game.desk_name == "original"

        room.game.phase = "ended"
        room.leave("Binh", ws_b)
        with pytest.raises(GameError):
            await room.handle("An", {"action": "rematch"}, ws_a, tok_a)

        await room.handle("An", {"action": "return_lobby"}, ws_a, tok_a)
        assert room.game is None
        assert "Binh" not in room.sessions
        assert ws_a.sent[-1]["view"]["phase"] == "lobby"
        assert [p["name"] for p in ws_a.sent[-1]["view"]["players"]] == ["An"]

    asyncio.run(flow())


def test_explicit_leave_action_in_lobby():
    room = Room("LV1")
    ws_a = StubSocket()
    ws_b = StubSocket()
    tok_a = room.register("An", ws_a)
    tok_b = room.register("Binh", ws_b)
    room.votes = {"An": "original", "Binh": "original"}

    async def flow():
        await room.handle("Binh", {"action": "leave"}, ws_b, tok_b)
        await asyncio.sleep(0)
        assert "Binh" not in room.conns
        assert "Binh" not in room.sessions
        assert "Binh" not in room.votes
        assert 1000 in ws_b.closed
        assert [p["name"] for p in ws_a.sent[-1]["view"]["players"]] == ["An"]

    asyncio.run(flow())


def test_stacked_nope_resets_timer_task():
    room = Room("NP1")
    ws_a = StubSocket()
    ws_b = StubSocket()
    room.register("An", ws_a)
    room.register("Binh", ws_b)
    room.game = Game(["An", "Binh"])
    room.game.start()

    async def flow():
        g = room.game
        g.nope = {
            "actor": "An",
            "card": g.players["An"].hand[0],
            "stack": [],
            "responded": set(),
            "effect": lambda: None,
        }
        g.nope_deadline = None
        await room._after_action_locked()
        first_task = room._nope_task
        first_deadline = g.nope_deadline
        assert first_task is not None and first_deadline is not None

        # Giả lập stack_nope đặt lại nope_deadline = None
        g.nope_deadline = None
        await room._after_action_locked()
        second_task = room._nope_task
        assert second_task is not None and second_task is not first_task
        await asyncio.sleep(0)
        assert first_task.cancelled()
        room._cancel_nope_timer()

    asyncio.run(flow())


def test_blind_play_allows_empty_card_id():
    from server.engine.cards import Card

    room = Room("BLD1")
    ws_a = StubSocket()
    ws_b = StubSocket()
    tok_a = room.register("An", ws_a)
    room.register("Binh", ws_b)
    room.game = Game(["An", "Binh"])
    room.game.start()
    room.game.turn_index = room.game.order.index("An")
    room.game.players["An"].blind = True
    room.game.players["An"].hand = [Card(id="skip.0.blind", type="skip", variant=0)]

    async def flow():
        await room.handle("An", {"action": "play", "card_id": ""}, ws_a, tok_a)
        assert room.game.players["An"].hand == []

    asyncio.run(flow())


def test_blind_manual_slot_play_respond_and_opaque_view():
    from server.engine.cards import Card

    room = Room("BLD2")
    ws_a = StubSocket()
    ws_b = StubSocket()
    tok_a = room.register("An", ws_a)
    tok_b = room.register("Binh", ws_b)
    room.game = Game(["An", "Binh"])
    room.game.start()
    room.game.turn_index = room.game.order.index("An")
    room.game.players["An"].blind = True
    c_defuse = Card(id="defuse.0.t0", type="defuse", variant=0)
    c_skip = Card(id="skip.0.t1", type="skip", variant=0)
    room.game.players["An"].hand = [c_defuse, c_skip]
    room.game.players["Binh"].blind = True
    b0 = Card(id="cat.0.b0", type="cat", variant=0)
    b1 = Card(id="favor.0.b1", type="favor", variant=0)
    room.game.players["Binh"].hand = [b0, b1]

    async def flow():
        # Verify opaque view before play
        view_a = room._view_for("An")
        assert view_a["you"]["hand"] == [
            {"id": "blind.0", "type": "hidden", "variant": 0, "blind_index": 0},
            {"id": "blind.1", "type": "hidden", "variant": 0, "blind_index": 1},
        ]
        # Manual blind play: slot 0 wastes exact defuse
        await room.handle("An", {"action": "play", "card_id": "blind.0"}, ws_a, tok_a)
        assert room.game.grave[-1].id == c_defuse.id
        assert [c.id for c in room.game.players["An"].hand] == [c_skip.id]
        # Broadcasted view to An only exposes 1 opaque blind.0 slot
        last_a = ws_a.sent[-1]["view"]["you"]["hand"]
        assert last_a == [{"id": "blind.0", "type": "hidden", "variant": 0, "blind_index": 0}]

        # Manual blind respond on favor: Binh gives exact blind.1 (b1) to An
        room.game._do_favor_pick(room.game.players["An"], "Binh")
        await room.handle("Binh", {"action": "respond", "payload": {"card_id": "blind.1"}}, ws_b, tok_b)
        assert room.game.pending is None
        assert [c.id for c in room.game.players["Binh"].hand] == [b0.id]
        assert any(c.id == b1.id for c in room.game.players["An"].hand)
        room._cancel_nope_timer()

    asyncio.run(flow())


def test_structured_error_codes_over_ws():
    with client.websocket_connect("/ws/ZZZZ?name=An") as ws:
        msg = ws.receive_json()
        assert msg["type"] == "error" and msg["code"] == "ROOM_NOT_FOUND"

    code = MANAGER.create()
    with client.websocket_connect(f"/ws/{code}?name=%20%20") as ws:
        msg = ws.receive_json()
        assert msg["type"] == "error" and msg["code"] == "INVALID_NAME"

    with client.websocket_connect(f"/ws/{code}?name=An") as a:
        _recv_state(a)
        with client.websocket_connect(f"/ws/{code}?name=An") as dup:
            msg = dup.receive_json()
            assert msg["type"] == "error" and msg["code"] == "NAME_TAKEN"
        a.send_json({"action": "unknown_xyz"})
        err = a.receive_json()
        assert err["type"] == "error" and err["code"] == "INVALID_ACTION"


def test_debug_flag_read_dynamically(monkeypatch):
    from server.rooms import _is_debug_enabled

    monkeypatch.delenv("EK_DEBUG", raising=False)
    assert _is_debug_enabled() is False
    monkeypatch.setenv("EK_DEBUG", "1")
    assert _is_debug_enabled() is True


def test_debug_rest_disabled_returns_403_and_health_flag(monkeypatch):
    monkeypatch.delenv("EK_DEBUG", raising=False)

    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["debug_enabled"] is False

    for method, path, kwargs in (
        ("get", "/api/debug/rooms", {}),
        ("get", "/api/debug/rooms/ABCD", {}),
        ("post", "/api/debug/rooms/ABCD/action", {"json": {"op": "start"}}),
    ):
        resp = getattr(client, method)(path, **kwargs)
        assert resp.status_code == 403
        assert resp.json()["code"] == "DEBUG_DISABLED"

    room = Room("DBG0")
    room.register("Alice", StubSocket())
    assert room._view_for("Alice")["debug_enabled"] is False

    monkeypatch.setenv("EK_DEBUG", "1")
    assert client.get("/api/health").json()["debug_enabled"] is True
    assert room._view_for("Alice")["debug_enabled"] is True
    assert client.get("/api/debug/rooms/ZZZZ").status_code == 404
    assert client.post("/api/debug/rooms/ZZZZ/action", json={"op": "start"}).status_code == 404


def test_debug_rest_full_workflow_when_enabled(monkeypatch):
    monkeypatch.setenv("EK_DEBUG", "1")

    code = client.post("/api/rooms").json()["code"]
    room = MANAGER.get(code)
    assert room is not None
    ws_a = StubSocket()
    ws_b = StubSocket()
    room.register("Alice", ws_a)
    room.register("Bob", ws_b)

    rooms_resp = client.get("/api/debug/rooms")
    assert rooms_resp.status_code == 200
    entry = next(r for r in rooms_resp.json() if r["code"] == code)
    assert entry["players"] == ["Alice", "Bob"]
    assert entry["started"] is False
    assert entry["phase"] == "lobby"

    inspect_lobby = client.get(f"/api/debug/rooms/{code}")
    assert inspect_lobby.status_code == 200
    lobby_snap = inspect_lobby.json()
    assert lobby_snap["started"] is False
    assert lobby_snap["game"] is None
    assert lobby_snap["debug_enabled"] is True

    # Invalid JSON & missing op & unknown op
    bad_json = client.post(
        f"/api/debug/rooms/{code}/action",
        content=b"{not-json",
        headers={"content-type": "application/json"},
    )
    assert bad_json.status_code == 400
    assert bad_json.json()["code"] == "INVALID_JSON"

    no_op = client.post(f"/api/debug/rooms/{code}/action", json={})
    assert no_op.status_code == 400
    assert no_op.json()["code"] == "INVALID_ACTION"

    unknown_op = client.post(f"/api/debug/rooms/{code}/action", json={"op": "nope_xyz"})
    assert unknown_op.status_code == 400
    assert unknown_op.json()["code"] == "GAME_ERROR"

    # Start game
    started = client.post(f"/api/debug/rooms/{code}/action", json={"op": "start"})
    assert started.status_code == 200
    snap = started.json()
    assert snap["started"] is True
    assert snap["phase"] == "playing"
    assert snap["game"]["phase"] == "playing"
    assert ws_a.sent[-1]["view"]["debug_enabled"] is True

    # give
    gave = client.post(
        f"/api/debug/rooms/{code}/action",
        json={"op": "give", "target": "Alice", "ctype": "skip", "variant": 0},
    )
    assert gave.status_code == 200
    alice_hand = next(p["hand"] for p in gave.json()["game"]["players"] if p["name"] == "Alice")
    skip_card = next(c for c in alice_hand if c["type"] == "skip")

    # remove_card
    removed = client.post(
        f"/api/debug/rooms/{code}/action",
        json={"op": "remove_card", "target": "Alice", "card_id": skip_card["id"]},
    )
    assert removed.status_code == 200
    alice_ids = [c["id"] for c in next(p["hand"] for p in removed.json()["game"]["players"] if p["name"] == "Alice")]
    assert skip_card["id"] not in alice_ids

    # put_deck
    put = client.post(
        f"/api/debug/rooms/{code}/action",
        json={"op": "put_deck", "ctype": "implodingkitten", "index": 0, "faceup": True},
    )
    assert put.status_code == 200
    top = put.json()["game"]["deck"][0]
    assert top["type"] == "implodingkitten" and top["faceup"] is True

    # set_turn & toggle_blind
    turned = client.post(
        f"/api/debug/rooms/{code}/action",
        json={"op": "set_turn", "target": "Bob", "turns_left": 2},
    )
    assert turned.status_code == 200
    assert turned.json()["game"]["turn"]["current"] == "Bob"
    assert turned.json()["game"]["turn"]["turns_left"] == 2

    blinded = client.post(
        f"/api/debug/rooms/{code}/action",
        json={"op": "toggle_blind", "target": "Bob"},
    )
    assert blinded.status_code == 200
    assert next(p["blind"] for p in blinded.json()["game"]["players"] if p["name"] == "Bob") is True

    # clear_pending
    room.game.pending = {"kind": "yes_no", "owner": "Bob", "data": {"question": "?"}}
    cleared = client.post(f"/api/debug/rooms/{code}/action", json={"op": "clear_pending"})
    assert cleared.status_code == 200
    assert cleared.json()["game"]["pending"] is None

    # scenario_boom (keep_defuse=False, auto_draw=False) + force_draw
    staged = client.post(
        f"/api/debug/rooms/{code}/action",
        json={
            "op": "scenario_boom",
            "target": "Alice",
            "bomb_type": "explodingkitten",
            "keep_defuse": False,
            "auto_draw": False,
        },
    )
    assert staged.status_code == 200
    staged_game = staged.json()["game"]
    assert staged_game["turn"]["current"] == "Alice"
    assert staged_game["deck"][0]["type"] == "explodingkitten"
    alice_state = next(p for p in staged_game["players"] if p["name"] == "Alice")
    assert alice_state["alive"] is True
    assert all(c["type"] != "defuse" for c in alice_state["hand"])

    drawn = client.post(
        f"/api/debug/rooms/{code}/action",
        json={"op": "force_draw", "target": "Alice"},
    )
    assert drawn.status_code == 200
    ended_game = drawn.json()["game"]
    assert ended_game["phase"] == "ended"
    assert ended_game["winner"] == "Bob"
    assert next(p["alive"] for p in ended_game["players"] if p["name"] == "Alice") is False

    # return_lobby & restart & scenario_boom with auto_draw=True
    lobby = client.post(f"/api/debug/rooms/{code}/action", json={"op": "return_lobby"})
    assert lobby.status_code == 200
    assert lobby.json()["started"] is False
    assert lobby.json()["game"] is None

    assert client.post(f"/api/debug/rooms/{code}/action", json={"op": "start"}).status_code == 200
    instant = client.post(
        f"/api/debug/rooms/{code}/action",
        json={
            "op": "scenario_boom",
            "target": "Bob",
            "bomb_type": "implodingkitten",
            "faceup": True,
            "keep_defuse": True,
            "auto_draw": True,
        },
    )
    assert instant.status_code == 200
    assert instant.json()["game"]["phase"] == "ended"
    assert instant.json()["game"]["winner"] == "Alice"


def test_set_avatar_syncs_in_lobby_and_game_and_validates():
    room = Room("CAT1")
    ws_a = StubSocket()
    ws_b = StubSocket()
    tok_a = room.register("Alice", ws_a)
    tok_b = room.register("Bob", ws_b)

    async def flow():
        with pytest.raises(GameError):
            await room.handle("Alice", {"action": "set_avatar", "avatar": "bad"}, ws_a, tok_a)
        with pytest.raises(GameError):
            await room.handle(
                "Alice",
                {"action": "set_avatar", "avatar": {"fur": "unknown_color"}},
                ws_a,
                tok_a,
            )

        await room.handle(
            "Alice",
            {
                "action": "set_avatar",
                "avatar": {
                    "fur": "ginger",
                    "pattern": "tabby",
                    "eyes": "derp",
                    "mouth": "beard",
                    "hat": "taco",
                    "acc": "shades",
                    "ignored_field": "evil",
                },
            },
            ws_a,
            tok_a,
        )
        lobby_view = room._view_for("Bob")
        alice_lobby = next(p for p in lobby_view["players"] if p["name"] == "Alice")
        assert alice_lobby["avatar"] == {
            "fur": "ginger",
            "pattern": "tabby",
            "eyes": "derp",
            "mouth": "beard",
            "hat": "taco",
            "acc": "shades",
        }
        assert "ignored_field" not in alice_lobby["avatar"]

        await room.handle("Alice", {"action": "vote_desk", "desk": "original"}, ws_a, tok_a)
        await room.handle("Bob", {"action": "toggle_ready"}, ws_b, tok_b)
        await room.handle("Alice", {"action": "start"}, ws_a, tok_a)
        game_view = room._view_for("Bob")
        alice_game = next(p for p in game_view["players"] if p["name"] == "Alice")
        assert alice_game["avatar"]["hat"] == "taco"

        await room.handle(
            "Bob",
            {
                "action": "set_avatar",
                "avatar": {
                    "fur": "potato",
                    "pattern": "hairy",
                    "eyes": "lasers",
                    "mouth": "rainbow",
                    "hat": "underwear",
                    "acc": "knife",
                },
            },
            ws_b,
            tok_b,
        )
        updated_view = room._view_for("Alice")
        bob_game = next(p for p in updated_view["players"] if p["name"] == "Bob")
        assert bob_game["avatar"] == {
            "fur": "potato",
            "pattern": "hairy",
            "eyes": "lasers",
            "mouth": "rainbow",
            "hat": "underwear",
            "acc": "knife",
        }

    asyncio.run(flow())


def test_spectator_join_privacy_actions_cap_and_promotion():
    from server.engine.cards import Card
    from server.rooms import MAX_SPECTATORS

    room = Room("SPC1")
    ws_a = StubSocket()
    ws_b = StubSocket()
    tok_a = room.register("An", ws_a)
    tok_b = room.register("Binh", ws_b)

    async def flow():
        await room.handle("Binh", {"action": "toggle_ready"}, ws_b, tok_b)
        await room.handle("An", {"action": "start"}, ws_a, tok_a)
        g = room.game
        assert g is not None
        first = g.order[0]
        g._say("bí mật riêng tư", private=first)
        g._say("sự kiện công khai")
        g.private_peeks[first] = [{"id": "peek.0", "type": "skip", "variant": 0}]
        bomb = g.debug_put_deck("explodingkitten", index=0)
        g.clairvoyance_targets[first] = {bomb.id}
        assert room._view_for(first)["you"].get("bomb_positions")
        g.pending = {
            "kind": "reorder",
            "owner": first,
            "data": {"cards": [{"id": "c1", "type": "skip", "variant": 0}], "reason": "alter"},
        }

        ws_s = StubSocket()
        tok_s = await room.join("Khach", ws_s)
        assert "Khach" in room.spectators
        assert room.spectator_count() == 1
        assert room.player_count() == 2

        # Trùng tên khán giả đang hoạt động vẫn bị từ chối
        with pytest.raises(SessionError) as dup_exc:
            await room.join("Khach", StubSocket())
        assert dup_exc.value.code == "NAME_TAKEN"

        view = room._view_for("Khach")
        assert view["you"]["spectator"] is True
        assert view["you"]["alive"] is False
        assert view["you"]["hand"] == []
        assert view["you"]["hand_count"] == 0
        assert "peek" not in view["you"]
        assert "bomb_positions" not in view["you"]
        assert view["spectator_count"] == 1
        assert "bí mật riêng tư" not in view["log"]
        assert "sự kiện công khai" in view["log"]
        assert all(e["text"] != "bí mật riêng tư" for e in view["log_entries"])
        assert view["pending"]["owner"] == first
        assert "cards" not in view["pending"]["data"]

        blocked_actions = [
            {"action": "play", "card_id": "x"},
            {"action": "combo", "combo": "pair", "card_ids": ["a", "b"]},
            {"action": "draw"},
            {"action": "respond", "payload": {}},
            {"action": "nope"},
            {"action": "pass_nope"},
            {"action": "play_now", "card_id": "x"},
            {"action": "start"},
            {"action": "toggle_ready"},
            {"action": "update_settings", "nope_seconds": 5},
            {"action": "vote_desk", "desk": "original"},
            {"action": "set_avatar", "avatar": {"fur": "ginger"}},
            {"action": "assets_ready"},
            {"action": "rematch"},
            {"action": "return_lobby"},
        ]
        for cmd in blocked_actions:
            with pytest.raises(GameError, match="khán giả"):
                await room.handle("Khach", cmd, ws_s, tok_s)

        # Khán giả được phép rời phòng ngay cả khi ván đang chơi
        await room.handle("Khach", {"action": "leave"}, ws_s, tok_s)
        await asyncio.sleep(0)
        assert "Khach" not in room.conns
        assert "Khach" not in room.spectators
        assert room.spectator_count() == 0

        # Kiểm tra giới hạn MAX_SPECTATORS = 20
        spec_socks = []
        for i in range(MAX_SPECTATORS):
            sw = StubSocket()
            await room.join(f"Spec{i}", sw)
            spec_socks.append((f"Spec{i}", sw))
        with pytest.raises(RoomFullError):
            await room.join("SpecOverflow", StubSocket())

        # Dọn bớt chỉ giữ 1 khán giả để test lên làm người chơi khi return_lobby
        for sname, sw in spec_socks[1:]:
            room.leave(sname, sw)
        assert room.spectator_count() == 1

        g.pending = None
        g.phase = "ended"
        g.winner = "An"
        await room.handle("An", {"action": "return_lobby"}, ws_a, tok_a)
        assert room.game is None
        assert room.spectator_count() == 0
        lobby_names = {p["name"] for p in room._view_for("Spec0")["players"]}
        assert lobby_names == {"An", "Binh", "Spec0"}

    asyncio.run(flow())


def test_turn_timer_autodraw_reset_and_pause(monkeypatch):
    from server.engine.cards import Card
    import server.rooms as rooms_mod

    monkeypatch.setattr(rooms_mod, "TURN_SECONDS", 0.08)

    room = Room("TMR1")
    ws_a = StubSocket()
    ws_b = StubSocket()
    tok_a = room.register("An", ws_a)
    tok_b = room.register("Binh", ws_b)

    async def flow():
        await room.handle("Binh", {"action": "toggle_ready"}, ws_b, tok_b)
        await room.handle("An", {"action": "start"}, ws_a, tok_a)
        g = room.game
        assert g is not None
        g.deck.cards = [
            Card(id=f"safe.{i}", type="cat", variant=0) for i in range(6)
        ]
        actor = g.order[g.turn_index]
        tok_actor = tok_a if actor == "An" else tok_b
        ws_actor = ws_a if actor == "An" else ws_b

        v1 = room._view_for(actor)
        assert v1["turn_timer"] is not None
        assert v1["turn_timer"]["actor"] == actor
        first_ends = v1["turn_timer"]["ends_ms"]

        # Đánh lá standby defuse (godcat as defuse) -> không nope/pending, reset deadline
        await asyncio.sleep(0.03)
        godcat = Card(id="gc.0", type="godcat", variant=0)
        g.players[actor].hand.append(godcat)
        await room.handle(actor, {"action": "play", "card_id": godcat.id, "as_type": "defuse"}, ws_actor, tok_actor)
        v2 = room._view_for(actor)
        assert v2["turn_timer"] is not None
        assert v2["turn_timer"]["ends_ms"] >= first_ends

        # Pending mở ra -> tạm dừng timer (turn_timer=None)
        g.pending = {"kind": "yes_no", "owner": actor, "data": {"question": "?"}}
        await room._after_action_locked(reset_turn_timer=True)
        assert room._view_for(actor)["turn_timer"] is None
        assert room._turn_timer_task is None

        # Xóa pending và kích hoạt lại -> chờ hết giờ tự động rút bài và đổi lượt
        g.pending = None
        await room._after_action_locked(reset_turn_timer=True)
        hand_before = len(g.players[actor].hand)
        await asyncio.sleep(0.14)
        assert len(g.players[actor].hand) == hand_before + 1
        assert g.order[g.turn_index] != actor
        assert any("hết giờ" in line.lower() for line in g.log)

        room._cancel_timers()

    asyncio.run(flow())


def test_preload_loading_barrier_and_timeout(monkeypatch):
    import server.rooms as rooms_mod
    from server.rooms import desk_image_urls

    urls = desk_image_urls("original")
    assert urls[0] == "/backside.jpg"
    assert any(u.startswith("/static/cards/explodingkitten/") for u in urls)
    assert all(
        u == "/backside.jpg" or client.get(u).status_code == 200
        for u in urls[:6]
    )
    img_resp = client.get("/static/cards/skip/0.jpg")
    assert img_resp.status_code == 200
    assert "max-age=" in img_resp.headers.get("cache-control", "")

    desks_img_resp = client.get("/api/desks/original/images")
    assert desks_img_resp.status_code == 200
    assert desks_img_resp.json()["desk"] == "original"
    assert "/backside.jpg" in desks_img_resp.json()["images"]

    room = Room("LOD1")
    ws_a = StubSocket()
    ws_b = StubSocket()
    tok_a = room.register("An", ws_a)
    tok_b = room.register("Binh", ws_b)

    async def flow():
        await room.handle("An", {"action": "vote_desk", "desk": "original"}, ws_a, tok_a)
        await room.handle("Binh", {"action": "toggle_ready"}, ws_b, tok_b)
        await room.handle("An", {"action": "start", "preload": True}, ws_a, tok_a)
        assert room.game is None
        assert room.current_phase() == "loading"
        va = room._view_for("An")
        assert va["phase"] == "loading"
        assert va["loading"]["desk"] == "original"
        assert va["loading"]["players"] == ["An", "Binh"]
        assert va["loading"]["ready"] == []
        assert va["loading"]["total"] == 2

        # Khán giả vào trong lúc đang loading không làm kẹt barrier
        ws_s = StubSocket()
        tok_s = await room.join("Spec", ws_s)
        assert room._view_for("Spec")["you"]["spectator"] is True
        with pytest.raises(GameError, match="khán giả"):
            await room.handle("Spec", {"action": "assets_ready"}, ws_s, tok_s)

        await room.handle("An", {"action": "assets_ready"}, ws_a, tok_a)
        assert room.current_phase() == "loading"
        assert room._view_for("An")["loading"]["ready"] == ["An"]

        await room.handle("Binh", {"action": "assets_ready"}, ws_b, tok_b)
        assert room.current_phase() == "playing"
        assert room.game is not None
        assert room.game.desk_name == "original"
        assert room._view_for("Spec")["you"]["spectator"] is True

        # Timeout cũng tự động vào game
        room.game.phase = "ended"
        room.game.winner = "An"
        monkeypatch.setattr(rooms_mod, "LOADING_TIMEOUT_SECONDS", 0.05)
        await room.handle("An", {"action": "rematch", "preload": True}, ws_a, tok_a)
        assert room.current_phase() == "loading"
        await asyncio.sleep(0.12)
        assert room.current_phase() == "playing"
        assert room.game is not None
        room._cancel_timers()

    asyncio.run(flow())


def test_rematch_reallocates_real_code_and_preserves_display_code():
    from server.rooms import RoomManager

    mgr = RoomManager()
    display_code = mgr.create()
    room = mgr.get(display_code)
    assert room is not None
    assert room.display_code == display_code
    assert room.real_code == display_code
    assert mgr.aliases[display_code] == display_code

    ws_a = StubSocket()
    ws_b = StubSocket()
    tok_a = room.register("An", ws_a)
    tok_b = room.register("Binh", ws_b)

    async def flow():
        await room.handle("Binh", {"action": "toggle_ready"}, ws_b, tok_b)
        await room.handle("An", {"action": "start"}, ws_a, tok_a)
        assert room.game is not None
        room.game.phase = "ended"
        room.game.winner = "An"

        await room.handle("An", {"action": "rematch"}, ws_a, tok_a)
        new_real = room.real_code
        assert room.display_code == display_code
        assert new_real != display_code
        assert mgr.aliases[display_code] == new_real
        assert mgr.get(display_code) is room
        assert mgr.get(new_real) is room
        assert display_code not in mgr.rooms
        assert mgr.rooms[new_real] is room

        view = room._view_for("An")
        assert view["display_code"] == display_code
        assert view["real_code"] == new_real
        room._cancel_timers()

    asyncio.run(flow())

    # Prune dọn cả rooms lẫn aliases
    room.conns.clear()
    room.last_active -= 5000
    mgr.prune()
    assert mgr.get(display_code) is None
    assert display_code not in mgr.aliases


def test_explicit_leave_deletes_empty_room_immediately():
    from fastapi.testclient import TestClient
    from server.main import app
    from server.rooms import RoomManager

    mgr = RoomManager()
    code = mgr.create()
    room = mgr.get(code)
    assert room is not None

    async def flow():
        ws_a = StubSocket()
        ws_b = StubSocket()
        tok_a = await room.join("An", ws_a)
        tok_b = await room.join("Binh", ws_b)

        await room.handle("An", {"action": "leave"}, ws_a, tok_a)
        assert mgr.get(code) is room

        await room.handle("Binh", {"action": "leave"}, ws_b, tok_b)
        assert mgr.get(code) is None
        assert code not in mgr.rooms
        assert code not in mgr.aliases

    asyncio.run(flow())

    # End-to-end qua HTTP/WS: rời phòng xong không còn trên /api/rooms và /api/rooms/{code} trả 404
    client = TestClient(app)
    api_code = client.post("/api/rooms").json()["code"]
    with client.websocket_connect(f"/ws/{api_code}?name=Solo") as ws:
        msg = ws.receive_json()
        assert msg["type"] == "state"
        ws.send_json({"action": "leave"})
    assert client.get(f"/api/rooms/{api_code}").status_code == 404
    assert all(r["code"] != api_code for r in client.get("/api/rooms").json())


def test_disconnect_empty_room_deleted_after_grace_and_cancelled_on_reconnect(monkeypatch):
    import server.rooms as rooms_mod
    from server.rooms import RoomManager

    monkeypatch.setattr(rooms_mod, "EMPTY_DISCONNECT_TTL_SECONDS", 0.08)
    mgr = RoomManager()
    code = mgr.create()
    room = mgr.get(code)
    assert room is not None

    async def flow():
        ws_a = StubSocket()
        tok_a = await room.join("An", ws_a)
        await room.handle_disconnect("An", ws_a)
        assert mgr.get(code) is room

        # Kết nối lại kịp (F5) thì huỷ hẹn giờ xóa phòng
        ws_a2 = StubSocket()
        await room.join("An", ws_a2, tok_a)
        await asyncio.sleep(0.12)
        assert mgr.get(code) is room

        # Mất kết nối hoàn toàn quá thời gian chờ -> tự xóa phòng
        await room.handle_disconnect("An", ws_a2)
        await asyncio.sleep(0.12)
        assert mgr.get(code) is None
        assert code not in mgr.rooms
        assert code not in mgr.aliases

    asyncio.run(flow())


def test_custom_desk_from_scratch_and_preset_play_and_rematch():
    from server.engine.deck import desk_detail
    from server.rooms import RoomManager

    mgr = RoomManager()
    code = mgr.create()
    room = mgr.get(code)
    assert room is not None

    async def flow():
        ws_a = StubSocket()
        ws_b = StubSocket()
        tok_a = await room.join("An", ws_a)
        tok_b = await room.join("Binh", ws_b)

        # Validation: quá ít lá thường, thiếu bom, hoặc sai preset bị từ chối
        with pytest.raises(GameError, match="tối thiểu"):
            await room.handle("An", {
                "action": "save_custom_desk",
                "title": "Quá ít",
                "counts": {"skip": 2, "explodingkitten": 2},
            }, ws_a, tok_a)
        with pytest.raises(GameError, match="bom"):
            await room.handle("An", {
                "action": "save_custom_desk",
                "title": "Thiếu bom",
                "counts": {"cat": 8, "skip": 4, "defuse": 2},
            }, ws_a, tok_a)
        with pytest.raises(GameError, match="preset"):
            await room.handle("An", {
                "action": "save_custom_desk",
                "title": "Sai preset",
                "preset": "khong-ton-tai",
                "counts": {"skip": 12, "explodingkitten": 2},
            }, ws_a, tok_a)

        # Tạo custom desk từ trống: cat được gom thành bộ 4 lá cùng biến thể, giữ nguyên Exploding Kitten
        await room.handle("An", {
            "action": "save_custom_desk",
            "title": "Mèo Hỗn Chiến",
            "counts": {"cat": 8, "skip": 4, "defuse": 2, "attack2x": 4, "explodingkitten": 3},
        }, ws_a, tok_a)
        custom1 = room.custom_desks["custom:1"]
        assert custom1["title"] == "Mèo Hỗn Chiến"
        assert custom1["card_count"] == 21
        assert custom1["counts"]["explodingkitten"] == 3
        assert sum(custom1["cards"]["explodingkitten"].values()) == 3
        assert all(cnt == 4 for cnt in custom1["cards"]["cat"].values())
        assert room.votes["An"] == "custom:1"

        # Non-host không được tạo hoặc xóa custom desk
        orig = desk_detail("original")
        tweaked_counts = dict(orig["counts"])
        tweaked_counts["explodingkitten"] = 5
        tweaked_counts["skip"] = tweaked_counts.get("skip", 0) + 2
        with pytest.raises(GameError, match="Host"):
            await room.handle("Binh", {
                "action": "save_custom_desk",
                "title": "Binh Forbidden",
                "preset": "original",
                "counts": tweaked_counts,
            }, ws_b, tok_b)
        with pytest.raises(GameError, match="Host"):
            await room.handle("Binh", {
                "action": "delete_custom_desk",
                "id": "custom:1",
            }, ws_b, tok_b)

        # Host tạo custom desk từ preset `original`, thêm 2 lá skip và đặt đúng 5 Exploding Kitten
        await room.handle("An", {
            "action": "save_custom_desk",
            "title": "Original Plus",
            "preset": "original",
            "counts": tweaked_counts,
        }, ws_a, tok_a)
        custom2 = room.custom_desks["custom:2"]
        assert custom2["preset"] == "original"
        assert custom2["counts"]["skip"] == orig["counts"]["skip"] + 2
        assert custom2["counts"]["explodingkitten"] == 5
        assert room.votes["An"] == "custom:2"

        # Non-host vẫn có thể vote custom desk của host
        await room.handle("Binh", {"action": "vote_desk", "desk": "custom:2"}, ws_b, tok_b)
        assert room.votes["Binh"] == "custom:2"

        # Host xóa custom:1, Binh bấm Sẵn sàng rồi Host bắt đầu với preload -> playing
        await room.handle("An", {"action": "delete_custom_desk", "id": "custom:1"}, ws_a, tok_a)
        assert "custom:1" not in room.custom_desks
        await room.handle("Binh", {"action": "toggle_ready"}, ws_b, tok_b)
        await room.handle("An", {"action": "start", "preload": True}, ws_a, tok_a)
        assert room.current_phase() == "loading"
        await room.handle("An", {"action": "assets_ready"}, ws_a, tok_a)
        await room.handle("Binh", {"action": "assets_ready"}, ws_b, tok_b)
        assert room.current_phase() == "playing"
        assert room.game is not None
        assert room.game.desk_name == "custom:2"
        assert "🃏 Bộ bài: Original Plus" in room.game.log
        # Chính xác 5 Exploding Kitten trong deck (không auto N-1=1)
        ek_in_deck = sum(1 for c in room.game.deck.cards if c.type == "explodingkitten")
        ek_in_hands = sum(
            1 for p in room.game.players.values() for c in p.hand if c.type == "explodingkitten"
        )
        assert ek_in_deck == 5
        assert ek_in_hands == 0

        # Về sảnh vẫn giữ lại custom desk đã tạo để chơi tiếp
        room.game.phase = "ended"
        room.game.winner = "An"
        await room.handle("An", {"action": "return_lobby"}, ws_a, tok_a)
        assert "custom:2" in room.custom_desks
        assert any(d["id"] == "custom:2" for d in room._view_for("An")["custom_desks"])
        room._cancel_timers()

    asyncio.run(flow())


def test_custom_desk_manual_bombs_and_initial_hand_size():
    from server.rooms import build_custom_desk_spec

    # Custom desk chỉ có Imploding Kitten (0 EK, 2 IK) vẫn hợp lệ và giữ đúng số bom
    spec_ik = build_custom_desk_spec(
        {
            "title": "Imploding Only",
            "counts": {
                "skip": 10,
                "attack2x": 6,
                "defuse": 2,
                "explodingkitten": 0,
                "implodingkitten": 2,
            },
        },
        creator="Host",
        desk_id="custom:ik",
    )
    assert "explodingkitten" not in spec_ik["counts"]
    assert spec_ik["counts"]["implodingkitten"] == 2
    assert spec_ik["card_count"] == 20

    g_ik = Game(["An", "Binh"], desk="custom:ik", custom_desk=spec_ik, initial_hand_size=6)
    g_ik.start()
    assert sum(1 for c in g_ik.deck.cards if c.type == "explodingkitten") == 0
    assert sum(1 for c in g_ik.deck.cards if c.type == "implodingkitten") == 2
    assert all(len(p.hand) == 7 for p in g_ik.players.values())  # 6 thường + 1 defuse
    assert all(
        c.type not in ("explodingkitten", "implodingkitten")
        for p in g_ik.players.values()
        for c in p.hand
    )

    # Non-custom preset desk vẫn giữ luật N-1 EK như cũ
    g_preset = Game(["An", "Binh", "Chi"], desk="original", initial_hand_size=3)
    g_preset.start()
    assert sum(1 for c in g_preset.deck.cards if c.type == "explodingkitten") == 2
    assert all(len(p.hand) == 4 for p in g_preset.players.values())  # 3 thường + 1 defuse


def test_host_ready_system_and_host_transfer():
    room = Room("HST1")
    ws_a = StubSocket()
    ws_b = StubSocket()
    ws_c = StubSocket()
    tok_a = room.register("An", ws_a)
    tok_b = room.register("Binh", ws_b)
    tok_c = room.register("Chi", ws_c)

    async def flow():
        assert room.host == "An"
        v = room._view_for("An")
        assert v["host"] == "An"
        assert v["ready"] == []
        by_name = {p["name"]: p for p in v["players"]}
        assert by_name["An"]["is_host"] is True and by_name["An"]["ready"] is True
        assert by_name["Binh"]["is_host"] is False and by_name["Binh"]["ready"] is False
        assert by_name["Chi"]["is_host"] is False and by_name["Chi"]["ready"] is False

        # Host không dùng toggle_ready; non-host không được start
        with pytest.raises(GameError, match="sẵn sàng"):
            await room.handle("An", {"action": "toggle_ready"}, ws_a, tok_a)
        with pytest.raises(GameError, match="Host"):
            await room.handle("Binh", {"action": "start"}, ws_b, tok_b)

        # Chưa đủ mọi người sẵn sàng -> Host không được start
        with pytest.raises(GameError, match="Sẵn sàng"):
            await room.handle("An", {"action": "start"}, ws_a, tok_a)

        # Toggle + explicit boolean ready
        await room.handle("Binh", {"action": "toggle_ready"}, ws_b, tok_b)
        assert "Binh" in room.ready
        with pytest.raises(GameError, match="Sẵn sàng"):
            await room.handle("An", {"action": "start"}, ws_a, tok_a)

        await room.handle("Chi", {"action": "toggle_ready", "ready": True}, ws_c, tok_c)
        assert room._view_for("An")["ready"] == ["Binh", "Chi"]
        with pytest.raises(GameError):
            await room.handle("Chi", {"action": "toggle_ready", "ready": "yes"}, ws_c, tok_c)

        # Host rời phòng -> Binh được thăng làm Host, bỏ khỏi tập ready
        await room.handle("An", {"action": "leave"}, ws_a, tok_a)
        assert room.host == "Binh"
        assert "Binh" not in room.ready
        assert room.ready == {"Chi"}
        v_after = room._view_for("Binh")
        assert v_after["host"] == "Binh"
        by_name2 = {p["name"]: p for p in v_after["players"]}
        assert by_name2["Binh"]["is_host"] is True and by_name2["Binh"]["ready"] is True
        assert by_name2["Chi"]["is_host"] is False and by_name2["Chi"]["ready"] is True

        # Host mới (Binh) bắt đầu ván khi Chi đã sẵn sàng -> ready bị xóa
        await room.handle("Binh", {"action": "start"}, ws_b, tok_b)
        assert room.game is not None
        assert room.ready == set()
        assert room._view_for("Binh")["host"] == "Binh"

        # Trong lúc chơi không được toggle_ready
        with pytest.raises(GameError):
            await room.handle("Chi", {"action": "toggle_ready"}, ws_c, tok_c)

        # Binh rời trước return_lobby -> Chi về sảnh trở thành Host mới
        room.game.phase = "ended"
        room.game.winner = "Chi"
        room.leave("Binh", ws_b, clear_session=True)
        await room.handle("Chi", {"action": "return_lobby"}, ws_c, tok_c)
        assert room.game is None
        assert room.host == "Chi"
        assert room.ready == set()
        room._cancel_timers()

    asyncio.run(flow())


def test_host_room_settings_validation_and_runtime_wiring():
    from server.engine.cards import Card
    from server.rooms import RoomUnavailableError

    code = client.post("/api/rooms").json()["code"]
    room = MANAGER.get(code)
    assert room is not None
    ws_a = StubSocket()
    ws_b = StubSocket()
    tok_a = room.register("An", ws_a)
    tok_b = room.register("Binh", ws_b)

    async def flow():
        defaults = room.effective_settings()
        assert defaults == {
            "nope_seconds": 2,
            "turn_seconds": 30,
            "initial_hand_size": 4,
            "max_players": 9,
            "allow_spectators": True,
        }

        # Non-host bị chặn đổi cài đặt
        with pytest.raises(GameError, match="Host"):
            await room.handle("Binh", {"action": "update_settings", "nope_seconds": 5}, ws_b, tok_b)

        # Các giá trị sai bị từ chối và không làm hỏng settings hiện tại
        for bad in (
            {"nope_seconds": 0},
            {"nope_seconds": 16},
            {"nope_seconds": True},
            {"turn_seconds": 5},
            {"turn_seconds": 121},
            {"initial_hand_size": 2},
            {"initial_hand_size": 8},
            {"initial_hand_size": 4.5},
            {"max_players": 1},
            {"max_players": 10},
            {"allow_spectators": "no"},
            {"nope_seconds": 5, "turn_seconds": 5},  # atomic: toàn bộ bị hủy
        ):
            with pytest.raises(GameError):
                await room.handle("An", {"action": "update_settings", **bad}, ws_a, tok_a)
        assert room.effective_settings() == defaults

        # Host cập nhật hợp lệ: nope=6s, turn=0 (tắt timer), hand=6, max_players=2, allow_spectators=False
        await room.handle("An", {
            "action": "update_settings",
            "nope_seconds": 6,
            "turn_seconds": 0,
            "initial_hand_size": 6,
            "max_players": 2,
            "allow_spectators": False,
        }, ws_a, tok_a)

        updated = room._view_for("Binh")["settings"]
        assert updated == {
            "nope_seconds": 6,
            "turn_seconds": 0,
            "initial_hand_size": 6,
            "max_players": 2,
            "allow_spectators": False,
        }

        # REST /api/rooms và /api/rooms/{code} phản ánh max_players = 2
        info = client.get(f"/api/rooms/{code}").json()
        assert info["max_players"] == 2
        listing = next(r for r in client.get("/api/rooms").json() if r["code"] == code)
        assert listing["max_players"] == 2

        # Người thứ 3 bị chặn vào phòng vì max_players=2
        with pytest.raises(RoomFullError):
            room.register("Chi", StubSocket())

        # Bắt đầu ván: kiểm tra initial_hand_size=6 (+1 defuse = 7), turn_timer=None, nope duration_ms=6000
        await room.handle("Binh", {"action": "toggle_ready"}, ws_b, tok_b)
        await room.handle("An", {"action": "start"}, ws_a, tok_a)
        g = room.game
        assert g is not None
        assert len(g.players["An"].hand) == 7
        assert len(g.players["Binh"].hand) == 7
        assert room._turn_timer_task is None
        assert room._view_for("An")["turn_timer"] is None

        # Không cho đổi cài đặt khi ván đang chơi
        with pytest.raises(GameError):
            await room.handle("An", {"action": "update_settings", "nope_seconds": 3}, ws_a, tok_a)

        # Spectators bị chặn với code SPECTATORS_DISABLED
        with pytest.raises(RoomUnavailableError) as spec_exc:
            await room.join("Spec", StubSocket())
        assert spec_exc.value.code == "SPECTATORS_DISABLED"

        # Kiểm tra cửa sổ Nope dùng nope_seconds=6 (duration_ms=6000)
        actor = g.order[g.turn_index]
        tok_actor = tok_a if actor == "An" else tok_b
        ws_actor = ws_a if actor == "An" else ws_b
        skip = Card(id="skip.0.settest", type="skip", variant=0)
        g.players[actor].hand.append(skip)
        await room.handle(actor, {"action": "play", "card_id": skip.id}, ws_actor, tok_actor)
        nw = room._view_for(actor)["nope_window"]
        assert nw is not None
        assert nw["duration_ms"] == 6000
        assert 4000 <= nw["remaining_ms"] <= 6000

        room._cancel_timers()

    asyncio.run(flow())

    # Khán giả bị chặn qua WS trả code SPECTATORS_DISABLED
    with client.websocket_connect(f"/ws/{code}?name=SpecWS") as sws:
        err = sws.receive_json()
        assert err["type"] == "error"
        assert err["code"] == "SPECTATORS_DISABLED"


def test_five_combo_dispatch_through_room_handle():
    from server.engine.cards import Card

    async def flow():
        room = Room("FIV5")
        ws_a, ws_b = StubSocket(), StubSocket()
        tok_a = room.register("An", ws_a)
        tok_b = room.register("Binh", ws_b)
        await room.handle("Binh", {"action": "toggle_ready"}, ws_b, tok_b)
        await room.handle("An", {"action": "start"}, ws_a, tok_a)
        g = room.game
        actor = g.order[g.turn_index]
        other = "Binh" if actor == "An" else "An"
        ws_actor, tok_actor = (ws_a, tok_a) if actor == "An" else (ws_b, tok_b)
        ws_other, tok_other = (ws_b, tok_b) if actor == "An" else (ws_a, tok_a)

        prize = Card(id="skip.0.five_prize", type="skip", variant=0)
        g.grave.append(prize)
        cats = [Card(id=f"cat.{v}.five_{v}", type="cat", variant=v) for v in (0, 2, 5, 7, 10)]
        g.players[actor].hand.extend(cats)

        await room.handle(
            actor,
            {"action": "combo", "combo": "five", "card_ids": [c.id for c in cats]},
            ws_actor,
            tok_actor,
        )
        assert g.nope is not None
        await room.handle(other, {"action": "pass_nope"}, ws_other, tok_other)
        if g.nope is not None:
            g.resolve_nope()
        assert g.pending is not None
        assert g.pending["kind"] == "pick_card"
        assert g.pending["data"]["source"] == "discard_pile"

        await room.handle(
            actor,
            {"action": "respond", "payload": {"card_id": prize.id}},
            ws_actor,
            tok_actor,
        )
        assert g.pending is None
        assert prize in g.players[actor].hand
        room._cancel_timers()

    asyncio.run(flow())


def test_name_limit_32_characters():
    code = MANAGER.create()
    ok_name = "A" * 32
    too_long = "B" * 33

    with client.websocket_connect(f"/ws/{code}?name={too_long}") as bad_ws:
        err = bad_ws.receive_json()
        assert err["type"] == "error" and err["code"] == "INVALID_NAME"

    with client.websocket_connect(f"/ws/{code}?name={ok_name}") as ok_ws:
        state = _recv_state(ok_ws)
        assert state["you"]["name"] == ok_name


def test_room_chat_broadcast_spectator_validation_and_rate_limit():
    import pytest
    from server.engine import GameError

    async def flow():
        room = Room("CHAT")
        ws_a, ws_b, ws_spec = StubSocket(), StubSocket(), StubSocket()
        tok_a = room.register("An", ws_a)
        tok_b = room.register("Binh", ws_b)

        await room.handle("An", {"action": "chat", "text": "  hello\nworld  "}, ws_a, tok_a)
        assert len(room.chat) == 1
        entry = room.chat[0]
        assert entry["sender"] == "An"
        assert entry["text"] == "hello world"
        assert entry["spectator"] is False
        assert entry["after_log_seq"] == 0
        assert room._view_for("Binh")["chat"][-1]["text"] == "hello world"

        with pytest.raises(GameError):
            await room.handle("An", {"action": "chat", "text": "   \n  "}, ws_a, tok_a)
        with pytest.raises(GameError):
            await room.handle("An", {"action": "chat", "text": "x" * 201}, ws_a, tok_a)

        await room.handle("Binh", {"action": "toggle_ready"}, ws_b, tok_b)
        await room.handle("An", {"action": "start"}, ws_a, tok_a)
        assert room.chat[0]["after_log_seq"] == 0

        tok_spec = room.register("KhanGia", ws_spec)
        await room.handle("KhanGia", {"action": "chat", "text": "Chúc vui!"}, ws_spec, tok_spec)
        spec_msg = room.chat[-1]
        assert spec_msg["sender"] == "KhanGia"
        assert spec_msg["spectator"] is True
        assert spec_msg["after_log_seq"] == room.game.log_seq

        for idx in range(4):
            await room.handle("An", {"action": "chat", "text": f"msg {idx}"}, ws_a, tok_a)
        with pytest.raises(GameError):
            await room.handle("An", {"action": "chat", "text": "spam!"}, ws_a, tok_a)

        room._cancel_timers()

    asyncio.run(flow())


def test_clairvoyance_reaction_window_room_timer_and_spectator_privacy():
    from server.engine.cards import Card
    from server.rooms import Room

    async def flow():
        room = Room("CLRV")
        ws_a, ws_b, ws_s = StubSocket(), StubSocket(), StubSocket()
        tok_a = room.register("An", ws_a)
        tok_b = room.register("Binh", ws_b)
        await room.handle("Binh", {"action": "toggle_ready", "ready": True}, ws_b, tok_b)
        await room.handle("An", {"action": "start"}, ws_a, tok_a)
        room.register("Spec", ws_s)

        g = room.game
        g.turn_index = g.order.index("An")
        g.players["An"].hand.append(Card(id="defuse.0.cvrt", type="defuse", variant=0))
        cv = Card(id="clairvoyance.0.cvrt", type="clairvoyance", variant=0)
        g.players["Binh"].hand.append(cv)
        g.deck.cards.append(Card(id="explodingkitten.0.cvrt", type="explodingkitten", variant=0))

        # An rút bom, Defuse, đặt vào index 2 (#3 từ đỉnh) -> mở cửa sổ Clairvoyance + timer
        await room.handle("An", {"action": "draw"}, ws_a, tok_a)
        await room.handle("An", {"action": "respond", "payload": {"index": 2}}, ws_a, tok_a)

        vb = room._view_for("Binh")
        va = room._view_for("An")
        vs = room._view_for("Spec")
        assert vb["clairvoyance_window"] is not None
        assert vb["clairvoyance_window"]["you_can_act"] is True
        assert va["clairvoyance_window"]["you_can_act"] is False
        assert vs["clairvoyance_window"]["you_can_act"] is False
        assert room._clairvoyance_task is not None
        assert vb["turn_timer"] is None  # tạm dừng timer lượt khi đang mở cửa sổ Clairvoyance

        # Binh kích hoạt Clairvoyance -> mở cửa sổ Nope, tạm dừng timer Clairvoyance
        await room.handle("Binh", {"action": "play_now", "card_id": cv.id}, ws_b, tok_b)
        assert g.nope is not None
        assert room._clairvoyance_task is None

        # An pass Nope -> Clairvoyance có hiệu lực, cửa sổ đóng, chỉ Binh thấy tracked_bombs
        await room.handle("An", {"action": "pass_nope"}, ws_a, tok_a)
        assert g.clairvoyance_window is None
        assert room._view_for("Binh")["you"]["tracked_bombs"] == [{"position": 3, "type": "explodingkitten"}]
        assert "tracked_bombs" not in room._view_for("An")["you"]
        assert "tracked_bombs" not in room._view_for("Spec")["you"]

        room._cancel_timers()

    asyncio.run(flow())
