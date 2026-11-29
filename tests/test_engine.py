"""Test engine theo resources/cards_desc/*.txt — chạy pytest không cần server."""

import random

import pytest

from server.engine import Game, GameError
from server.engine.cards import CARD_META, Card
from server.engine.deck import Deck

# ---------- helpers ----------


def make_game(n=3, seed=42):
    random.seed(seed)
    g = Game([f"P{i}" for i in range(n)])
    g.start()
    g.turn_index = 0  # deterministic: P0 luôn đi trước (deck xáo khác theo pool)
    return g


def cur(g):
    return g.players[g.order[g.turn_index]]


def give(g, name, ctype, variant=0):
    """Lấy 1 lá từ deck (khớp type/variant) đưa vào tay; không có thì chế lá giả."""
    for i, c in enumerate(g.deck.cards):
        if c.type == ctype and c.variant == variant:
            card = g.deck.cards.pop(i)
            g.players[name].hand.append(card)
            return card
    g._card_seq += 1
    card = Card(id=f"{ctype}.{variant}.test.{g._card_seq}", type=ctype, variant=variant)
    g.players[name].hand.append(card)
    return card


def find_hand(g, name, ctype):
    return next((c for c in g.players[name].hand if c.type == ctype), None)


def hand_ids(g, name):
    return [c.id for c in g.players[name].hand]


def play_type(g, name, ctype, **kw):
    card = find_hand(g, name, ctype)
    assert card is not None, f"{name} không có {ctype}"
    g.play_card(name, card.id, **kw)


def act(g, name, ctype, **kw):
    """Chơi thẻ + đóng cửa sổ Nope nếu mở (mặc định thẻ nopeable mở window)."""
    play_type(g, name, ctype, **kw)
    if g.nope is not None:
        all_pass(g)


def all_pass(g):
    for p in g.alive():
        if p.name != g.nope["actor"] and p.name not in g.nope["responded"]:
            g.pass_nope(p.name)
    g.resolve_nope()


def force_turn(g, name):
    """Ép turn về người chơi name (giả định cùng alive)."""
    g.turn_index = g.order.index(name)


# ---------- chia bài ----------


class TestDeal:
    def test_formula(self):
        g = make_game(4)
        for name in g.order:
            p = g.players[name]
            assert len(p.hand) == 5  # 4 thường + 1 defuse
            assert p.has_type("defuse")
        ek_in_deck = sum(1 for c in g.deck.cards if c.type == "explodingkitten")
        assert ek_in_deck == 3  # N-1
        total = (sum(len(p.hand) for p in g.players.values())
                 + g.deck.size() + len(g.stash))
        pool = Deck()
        pool.load_pool("original")
        non_bomb = sum(1 for c in pool.cards if c.type != "explodingkitten")
        assert total == non_bomb + 3  # original.json có sẵn 20 bom bị engine lọc, thay bằng N-1 bom mới

    def test_stash_six(self):
        g = make_game(4)
        assert len(g.stash) == 6
        assert all(c.type not in ("explodingkitten", "implodingkitten") for c in g.stash)
        assert all(c.id for c in g.stash)

    def test_unique_ids(self):
        g = make_game(3)
        ids = [c.id for c in g.deck.cards] + [c.id for c in g.stash] + [
            c.id for p in g.players.values() for c in p.hand]
        assert len(ids) == len(set(ids))


# ---------- lượt & rút ----------


class TestTurn:
    def test_draw_ends_turn(self):
        g = make_game(2)
        first = cur(g).name
        other = g.order[1 - g.order.index(first)]
        put_top_safe(g, "skip")
        g.draw(first)
        assert cur(g).name == other

    def test_skip_consumes_turn(self):
        g = make_game(3)
        first = cur(g).name
        give(g, first, "skip")
        act(g, first, "skip")
        assert cur(g).name != first

    def test_superskip_clears_bonus(self):
        g = make_game(2)
        first = cur(g).name
        cur(g).extra_turns = 3
        give(g, first, "superskip")
        act(g, first, "superskip")
        assert cur(g).name != first

    def test_attack_gives_next_2(self):
        g = make_game(3)
        first = cur(g).name
        nxt_name = g.order[(g.turn_index + 1) % 3]
        give(g, first, "attack2x")
        act(g, first, "attack2x")
        assert cur(g).name == nxt_name
        assert g.turns_left == 2  # 1 lượt cơ bản + 1 lượt thưởng

    def test_reverse_flips(self):
        g = make_game(3)
        first = cur(g).name
        idx = g.turn_index
        give(g, first, "reverse")
        act(g, first, "reverse")
        assert g.direction == -1

    def test_personalattack_keeps_turn(self):
        g = make_game(2)
        first = cur(g).name
        give(g, first, "personalattack3x")
        act(g, first, "personalattack3x")
        assert cur(g).name == first  # vẫn lượt mình
        assert g.turns_left == 3  # +2 lượt NGAY, không qua vòng

    def test_shuffle_is_noop_visible(self):
        g = make_game(2)
        first = cur(g).name
        give(g, first, "shuffle")
        n = g.deck.size()  # đo sau give: give pop lá thật khỏi deck
        act(g, first, "shuffle")
        assert g.deck.size() == n


def put_top_safe(g, ctype):
    """Chuyển 1 lá ctype trong deck lên đỉnh."""
    for i in range(len(g.deck.cards)):
        if g.deck.cards[i].type == ctype:
            g.deck.cards.append(g.deck.cards.pop(i))
            return
    raise AssertionError(ctype)


# ---------- rút bom / rescue ----------


class TestDrawResolution:
    def test_defuse_then_pick_index(self):
        g = make_game(2)
        first = cur(g).name
        put_top_safe(g, "explodingkitten")
        g.draw(first)
        assert g.pending and g.pending["kind"] == "pick_index"
        size_before = g.deck.size()
        g.respond(first, {"index": 2})
        assert g.pending is None
        assert g.deck.size() == size_before + 1
        assert not find_hand(g, first, "defuse")

    def test_bomb_kill_keeps_hand(self):
        g = make_game(3)
        first = cur(g).name
        p = g.players[first]
        dfuse = find_hand(g, first, "defuse")
        p.hand.remove(dfuse)  # bỏ defuse để chết
        put_top_safe(g, "explodingkitten")
        g.draw(first)
        assert not p.alive
        assert len(p.hand) > 0  # chết GIỮ tay bài (phục vụ feedthedead/graverobber)
        assert any(c.type == "explodingkitten" for c in g.grave)

    def test_streaking_keep_decline_falls_through(self):
        g = make_game(2)
        first = cur(g).name
        p = g.players[first]
        for c in list(p.hand):
            if c.type == "defuse":
                p.hand.remove(c)
        give(g, first, "streakingkitten", 1)
        put_top_safe(g, "explodingkitten")
        g.draw(first)
        assert g.pending["kind"] == "yes_no"
        g.respond(first, {"value": True})
        streak = find_hand(g, first, "streakingkitten")
        assert streak is not None  # giữ bom MIỄN LÀ streaking còn trên tay
        assert any(c.type == "explodingkitten" for c in p.hand)  # giữ bom trên tay

    def test_streaking_priority_over_defuse_accept_and_decline(self):
        # 1. Có cả Streaking Kitten + Defuse rút EK đầu -> hỏi Streaking trước, chọn True giữ EK và bảo toàn Defuse
        g = make_game(2)
        first = cur(g).name
        p = g.players[first]
        assert find_hand(g, first, "defuse") is not None
        give(g, first, "streakingkitten", 1)
        put_top_safe(g, "explodingkitten")
        g.draw(first)
        assert g.pending is not None
        assert g.pending["kind"] == "yes_no"
        assert g.pending["data"]["question"] == (
            "Dùng Streaking Kitten giữ Exploding Kitten trên tay (không tốn Defuse)?"
        )
        assert g.pending["data"]["card"]["type"] == "explodingkitten"
        assert find_hand(g, first, "defuse") is not None  # chưa tiêu tốn Defuse

        g.respond(first, {"value": True})
        assert g.pending is None
        assert p.alive is True
        assert find_hand(g, first, "streakingkitten") is not None
        assert find_hand(g, first, "explodingkitten") is not None
        assert find_hand(g, first, "defuse") is not None

        # 2. Chọn False -> rơi xuống dùng Defuse (pick_index)
        g2 = make_game(2)
        first2 = cur(g2).name
        p2 = g2.players[first2]
        give(g2, first2, "streakingkitten", 1)
        put_top_safe(g2, "explodingkitten")
        g2.draw(first2)
        assert g2.pending["kind"] == "yes_no"
        g2.respond(first2, {"value": False})
        assert g2.pending is not None
        assert g2.pending["kind"] == "pick_index"
        assert g2.pending["data"]["reason"] == "defuse"
        assert find_hand(g2, first2, "defuse") is None
        assert find_hand(g2, first2, "streakingkitten") is not None
        assert find_hand(g2, first2, "explodingkitten") is None
        g2.respond(first2, {"index": 0})
        assert g2.pending is None
        assert p2.alive is True

    def test_streaking_second_exploding_kitten_falls_through_or_kills(self):
        # 1. Đang giữ Streaking + EK thứ 1 + Defuse -> rút EK thứ 2 -> bỏ qua Streaking, dùng ngay Defuse
        g = make_game(3)
        first = cur(g).name
        p = g.players[first]
        p.hand = [c for c in p.hand if c.type not in ("zombiekitten", "godcat", "explodingkitten")]
        if not p.has_type("defuse"):
            give(g, first, "defuse")
        give(g, first, "streakingkitten", 1)
        ek1 = Card(id="explodingkitten.0.held", type="explodingkitten", variant=0)
        p.hand.append(ek1)
        ek2 = g.debug_put_deck("explodingkitten", index=0)

        g.draw(first)
        assert g.pending is not None
        assert g.pending["kind"] == "pick_index"
        assert g.pending["data"]["reason"] == "defuse"
        assert find_hand(g, first, "defuse") is None
        assert ek1 in p.hand
        assert ek2 not in p.hand
        g.respond(first, {"index": 0})
        assert g.pending is None
        assert p.alive is True
        assert ek1 in p.hand

        # 2. Không còn Defuse/Zombie/Godcat -> EK thứ 2 giết người chơi
        g2 = make_game(3)
        first2 = cur(g2).name
        p2 = g2.players[first2]
        p2.hand = [c for c in p2.hand if c.type not in ("defuse", "zombiekitten", "godcat", "explodingkitten")]
        give(g2, first2, "streakingkitten", 1)
        ek1_b = Card(id="explodingkitten.0.held2", type="explodingkitten", variant=0)
        p2.hand.append(ek1_b)
        ek2_b = g2.debug_put_deck("explodingkitten", index=0)

        g2.draw(first2)
        assert p2.alive is False
        assert g2.pending is None
        assert ek2_b in g2.grave

    def test_receive_bomb_streaking_priority_and_imploding_bypass(self):
        # 1. Nhận Exploding Kitten qua _receive_card khi có Streaking + Defuse -> hỏi Streaking trước
        g = make_game(2)
        target = g.order[1]
        p = g.players[target]
        p.hand = [c for c in p.hand if c.type not in ("zombiekitten", "godcat", "explodingkitten")]
        if not p.has_type("defuse"):
            give(g, target, "defuse")
        give(g, target, "streakingkitten", 1)
        ek = Card(id="explodingkitten.0.recv", type="explodingkitten", variant=0)

        g._receive_card(p, ek)
        assert g.pending is not None
        assert g.pending["kind"] == "yes_no"
        assert g.pending["owner"] == target
        assert g.pending["data"]["question"] == (
            "Dùng Streaking Kitten giữ Exploding Kitten trên tay (không tốn Defuse)?"
        )
        assert g.pending["data"]["card"]["type"] == "explodingkitten"
        assert find_hand(g, target, "defuse") is not None

        g.respond(target, {"value": True})
        assert g.pending is None
        assert ek in p.hand
        assert find_hand(g, target, "streakingkitten") is not None
        assert find_hand(g, target, "defuse") is not None

        # 2. Nhận Imploding Kitten qua _receive_card -> KHÔNG kích hoạt Streaking Kitten, rơi xuống Defuse
        g2 = make_game(2)
        target2 = g2.order[1]
        p2 = g2.players[target2]
        p2.hand = [c for c in p2.hand if c.type not in ("zombiekitten", "godcat", "explodingkitten")]
        if not p2.has_type("defuse"):
            give(g2, target2, "defuse")
        give(g2, target2, "streakingkitten", 1)
        imp = Card(id="implodingkitten.0.recv", type="implodingkitten", variant=0)

        g2._receive_card(p2, imp)
        assert g2.pending is not None
        assert g2.pending["kind"] == "pick_index"
        assert g2.pending["data"]["reason"] == "defuse_receive"
        assert find_hand(g2, target2, "defuse") is None

    def test_blind_streaking_priority_over_standby_defuse(self):
        g = make_game(3)
        first = cur(g).name
        p = g.players[first]
        p.blind = True
        p.standby_defuse = True
        p.hand = [Card(id="streakingkitten.0.bsp", type="streakingkitten", variant=0)]
        bomb = g.debug_put_deck("explodingkitten", index=0)

        g.draw(first)
        assert p.alive is True
        assert p.blind is False
        assert p.standby_defuse is True
        assert bomb in p.hand
        assert g.pending is None

    def test_streaking_receive_second_bomb_cannot_hold_two(self):
        # Đang giữ Streaking + EK thứ 1 + Defuse -> nhận thêm EK thứ 2 (vd Favor/Combo) -> dùng Defuse, không giữ 2 bom
        g = make_game(2)
        target = g.order[1]
        p = g.players[target]
        p.hand = [c for c in p.hand if c.type not in ("zombiekitten", "godcat", "explodingkitten")]
        if not p.has_type("defuse"):
            give(g, target, "defuse")
        give(g, target, "streakingkitten", 1)
        ek1 = Card(id="explodingkitten.0.r1", type="explodingkitten", variant=0)
        p.hand.append(ek1)
        ek2 = Card(id="explodingkitten.0.r2", type="explodingkitten", variant=0)

        g._receive_card(p, ek2)
        assert g.pending is not None
        assert g.pending["kind"] == "pick_index"
        assert g.pending["data"]["reason"] == "defuse_receive"
        assert sum(1 for c in p.hand if c.type == "explodingkitten") == 1
        assert ek1 in p.hand
        g.respond(target, {"index": 0})
        assert p.alive is True

        # Không có Defuse/Zombie/Godcat -> nhận EK thứ 2 sẽ chết ngay
        g2 = make_game(2)
        t2 = g2.order[1]
        p2 = g2.players[t2]
        p2.hand = [Card(id="streakingkitten.0.r2b", type="streakingkitten", variant=0), Card(id="explodingkitten.0.r1b", type="explodingkitten", variant=0)]
        ek2_b = Card(id="explodingkitten.0.r2b", type="explodingkitten", variant=0)
        g2._receive_card(p2, ek2_b)
        assert p2.alive is False
        assert sum(1 for c in p2.hand if c.type == "explodingkitten") == 1

    def test_streaking_illtakethat_second_bomb_cannot_hold_two(self):
        g = make_game(2)
        actor = cur(g).name
        victim = g.order[1]
        pa = g.players[actor]
        pa.hand = [c for c in pa.hand if c.type not in ("zombiekitten", "godcat", "explodingkitten")]
        if not pa.has_type("defuse"):
            give(g, actor, "defuse")
        give(g, actor, "streakingkitten", 1)
        ek1 = Card(id="explodingkitten.0.it1", type="explodingkitten", variant=0)
        pa.hand.append(ek1)

        g.players[victim].illtake_by = actor
        force_turn(g, victim)
        ek2 = g.debug_put_deck("explodingkitten", index=0)
        g.draw(victim)

        assert g.pending is not None
        assert g.pending["owner"] == actor
        assert g.pending["kind"] == "pick_index"
        assert g.pending["data"]["reason"] == "defuse"
        assert sum(1 for c in pa.hand if c.type == "explodingkitten") == 1
        assert ek1 in pa.hand
        assert ek2 not in pa.hand

    def test_feed_the_dead_enforces_streaking_one_bomb_cap(self):
        # 1. Người chết không có Streaking Kitten (chỉ có 1 Defuse) được dâng 2 EK -> EK1 tốn Defuse, EK2 giết chết
        g = make_game(4)
        actor, g1, g2, dead_name = g.order[0], g.order[1], g.order[2], g.order[3]
        force_turn(g, actor)
        g.players[dead_name].alive = False
        g.players[dead_name].hand = [Card(id="defuse.0.fd_target", type="defuse", variant=0)]

        ek1 = Card(id="explodingkitten.0.fd1", type="explodingkitten", variant=0)
        ek2 = Card(id="explodingkitten.0.fd2", type="explodingkitten", variant=0)
        ftd = give(g, actor, "feedthedead")
        g.players[actor].hand = [ftd]
        g.players[g1].hand = [ek1]
        g.players[g2].hand = [ek2]

        g.play_card(actor, ftd.id)
        all_pass(g)
        assert g.pending["kind"] == "pick_player"
        g.respond(actor, {"player": dead_name})
        assert g.pending["owner"] == g1
        g.respond(g1, {"card_id": ek1.id})
        assert g.pending["owner"] == g2
        g.respond(g2, {"card_id": ek2.id})

        assert g.players[dead_name].alive is True
        assert g.pending is not None
        assert g.pending["owner"] == dead_name
        assert g.pending["kind"] == "pick_index"
        g.respond(dead_name, {"index": 0})
        assert g.players[dead_name].alive is False

        # 2. Người chết có sẵn Streaking + Defuse, nhận 2 EK -> giữ đúng 1 EK, EK2 tốn Defuse
        g_ok = make_game(4)
        a_ok, g1_ok, g2_ok, dead_ok = g_ok.order[0], g_ok.order[1], g_ok.order[2], g_ok.order[3]
        force_turn(g_ok, a_ok)
        g_ok.players[dead_ok].alive = False
        g_ok.players[dead_ok].hand = [
            Card(id="streakingkitten.0.fd_ok", type="streakingkitten", variant=0),
            Card(id="defuse.0.fd_ok", type="defuse", variant=0),
        ]
        ek_a = Card(id="explodingkitten.0.fda", type="explodingkitten", variant=0)
        ek_b = Card(id="explodingkitten.0.fdb", type="explodingkitten", variant=0)
        ftd_ok = give(g_ok, a_ok, "feedthedead")
        g_ok.players[a_ok].hand = [ftd_ok]
        g_ok.players[g1_ok].hand = [ek_a]
        g_ok.players[g2_ok].hand = [ek_b]
        g_ok.play_card(a_ok, ftd_ok.id)
        all_pass(g_ok)
        g_ok.respond(a_ok, {"player": dead_ok})
        g_ok.respond(g1_ok, {"card_id": ek_a.id})
        g_ok.respond(g2_ok, {"card_id": ek_b.id})

        assert g_ok.players[dead_ok].alive is True
        assert sum(1 for c in g_ok.players[dead_ok].hand if c.type == "explodingkitten") == 1
        assert g_ok.pending is not None
        assert g_ok.pending["kind"] == "pick_index"
        g_ok.respond(dead_ok, {"index": 0})
        assert g_ok.pending is None
        assert g_ok.players[dead_ok].alive is True
        assert sum(1 for c in g_ok.players[dead_ok].hand if c.type == "explodingkitten") == 1

    def test_streaking_keep_callback_defensively_blocks_second_bomb(self):
        g = make_game(2)
        first = cur(g).name
        p = g.players[first]
        p.hand = [c for c in p.hand if c.type not in ("zombiekitten", "godcat", "explodingkitten")]
        if not p.has_type("defuse"):
            give(g, first, "defuse")
        give(g, first, "streakingkitten", 1)
        ek1 = Card(id="explodingkitten.0.cb1", type="explodingkitten", variant=0)
        ek2 = Card(id="explodingkitten.0.cb2", type="explodingkitten", variant=0)
        p.hand.append(ek1)

        g._streaking_keep(p, ek2, remaining=1, end_after=False)
        assert ek2 not in p.hand
        assert sum(1 for c in p.hand if c.type == "explodingkitten") == 1
        assert g.pending is not None and g.pending["kind"] == "pick_index"
        g.respond(first, {"index": 0})

        p.hand.append(Card(id="defuse.0.cb2", type="defuse", variant=0))
        ek3 = Card(id="explodingkitten.0.cb3", type="explodingkitten", variant=0)
        g._streaking_keep_received(p, ek3)
        assert ek3 not in p.hand
        assert sum(1 for c in p.hand if c.type == "explodingkitten") == 1
        assert g.pending is not None and g.pending["kind"] == "pick_index"

    def test_imploding_first_lay_faceup_back(self):
        g = make_game(2)
        first = cur(g).name
        imp = give(g, first, "implodingkitten")  # mượn lá để đặt deck
        g.players[first].hand.remove(imp)
        imp.faceup = False
        g.deck.insert(imp, 0)
        size_before = g.deck.size()
        g.draw(first)
        assert g.pending["kind"] == "pick_index"
        assert g.revealed and g.revealed[0].type == "implodingkitten"
        g.respond(first, {"index": 0})
        assert imp.faceup is True
        assert g.deck.size() == size_before  # chèn lại, KHÔNG tốn defuse
        assert find_hand(g, first, "defuse") is not None

    def test_zombie_revives_dead(self):
        g = make_game(3)
        victim = g.order[2]
        g.players[victim].alive = False
        first = cur(g).name
        p = g.players[first]
        for c in list(p.hand):
            if c.type == "defuse":
                p.hand.remove(c)
        give(g, first, "zombiekitten")
        put_top_safe(g, "explodingkitten")
        g.draw(first)
        assert g.pending["kind"] == "yes_no"  # dùng zombie?
        g.respond(first, {"value": True})
        assert g.pending["kind"] == "pick_index"  # chèn bom lại
        g.respond(first, {"index": 5})
        assert g.pending["kind"] == "pick_player"  # hồi sinh ai?
        g.respond(first, {"player": victim})
        assert g.players[victim].alive
        assert find_hand(g, first, "zombiekitten") is None


# ---------- nope ----------


class TestNope:
    def test_nope_cancels_action(self):
        g = make_game(3)
        first = cur(g).name
        give(g, first, "skip")
        give(g, "P1", "nope")
        play_type(g, first, "skip")
        assert g.nope is not None
        g.stack_nope("P1")  # 1 Nope lẻ -> hủy
        all_pass(g)
        assert any("Nope" in m for m in g.log)
        # skip bị hủy -> vẫn lượt first
        assert cur(g).name == first

    def test_double_nope_reinstates(self):
        g = make_game(3)
        first = cur(g).name
        give(g, first, "shuffle")
        give(g, "P1", "nope")
        give(g, "P2", "nope")
        play_type(g, first, "shuffle")
        g.stack_nope("P1")
        g.stack_nope("P2")
        g.resolve_nope()
        assert g.phase == "playing"

    def test_cannot_nope_self(self):
        g = make_game(2)
        first = cur(g).name
        give(g, first, "skip")
        give(g, first, "nope")
        play_type(g, first, "skip")
        with pytest.raises(GameError):
            g.stack_nope(first)

    def test_play_card_blocked_in_window(self):
        g = make_game(2)
        first = cur(g).name
        give(g, first, "skip")
        give(g, first, "skip", 1)
        give(g, "P1", "nope")
        play_type(g, first, "skip")
        with pytest.raises(GameError):
            play_type(g, first, "skip")


# ---------- nhóm thẻ nhìn/xáo ----------


class TestFutureCards:
    def test_seethefuture_private_peek(self):
        g = make_game(2)
        first = cur(g).name
        expected = [c.to_dict() for c in g.deck.peek(3)]
        give(g, first, "seethefuture3x")
        act(g, first, "seethefuture3x")
        assert g.private_peeks[first] == expected

    def test_alter_future_reorder(self):
        g = make_game(2)
        first = cur(g).name
        top_before = [c.type for c in g.deck.peek(3)]
        give(g, first, "alter3x")
        act(g, first, "alter3x")
        assert g.pending["kind"] == "reorder"
        ids = [c["id"] for c in g.pending["data"]["cards"]]
        g.respond(first, {"order": list(reversed(ids))})
        assert [c.type for c in g.deck.peek(3)] == list(reversed(top_before))

    def test_revealfuture_public(self):
        g = make_game(2)
        first = cur(g).name
        give(g, first, "revealthefuture3x")
        expected = [c.to_dict() for c in g.deck.peek(3)]
        act(g, first, "revealthefuture3x")
        assert [c.to_dict() for c in g.revealed] == expected

    def test_sharethefuture_shows_next_alive_and_persists_until_next_acts(self):
        g = make_game(3)
        first = cur(g).name
        nxt = g._next_alive(g.current()).name
        other = next(n for n in g.order if n not in (first, nxt))
        # Đảm bảo lá đỉnh sau reorder không phải bom để draw() an toàn
        g.debug_put_deck("skip", index=0)
        g.debug_put_deck("favor", index=0)
        g.debug_put_deck("shuffle", index=0)
        give(g, first, "sharethefuture3x")
        act(g, first, "sharethefuture3x")
        assert g.pending["kind"] == "reorder"
        ids = [c["id"] for c in g.pending["data"]["cards"]]
        reordered = list(reversed(ids))
        g.respond(first, {"order": reordered})

        expected = [c.to_dict() for c in g.deck.peek(3)]
        assert [c["id"] for c in expected] == reordered
        nxt_view = g.view(nxt)["you"]
        assert nxt_view.get("peek") == expected
        assert nxt_view.get("peek_meta", {}).get("source") == "share"
        assert nxt_view.get("peek_meta", {}).get("from") == first
        assert "peek" not in g.view(first)["you"]
        assert "peek" not in g.view(other)["you"]

        # Người đánh tiếp tục rút kết lượt -> người kế tiếp vẫn giữ peek đã được chia sẻ
        g.draw(first)
        assert cur(g).name == nxt
        assert g.view(nxt)["you"].get("peek") == expected

        # Khi chính người kế tiếp hành động -> peek được dọn
        give(g, nxt, "skip")
        act(g, nxt, "skip")
        assert "peek" not in g.view(nxt)["you"]

    def test_sharethefuture_respects_direction_and_skips_dead(self):
        g = make_game(4)
        first = cur(g).name
        idx = g.order.index(first)
        g.direction = -1
        dead_name = g.order[(idx - 1) % 4]
        expected_nxt = g.order[(idx - 2) % 4]
        g.players[dead_name].alive = False

        give(g, first, "sharethefuture3x")
        act(g, first, "sharethefuture3x")
        ids = [c["id"] for c in g.pending["data"]["cards"]]
        g.respond(first, {"order": ids})

        assert g.view(expected_nxt)["you"].get("peek") == [c.to_dict() for c in g.deck.peek(3)]
        assert "peek" not in g.view(dead_name)["you"]

    def test_clairvoyance_bomb_positions(self):
        g = make_game(3)
        first, w1, w2 = g.order[0], g.order[1], g.order[2]
        # Trạng thái bình thường: chưa ai đặt bom -> bị khóa, không đánh được
        cv1 = give(g, w1, "clairvoyance")
        cv2 = give(g, w2, "clairvoyance")
        assert g.view(w1)["you"]["can_clairvoyance"] is False
        with pytest.raises(GameError):
            g.play_now(w1, cv1.id)
        with pytest.raises(GameError):
            g.play_card(first, cv1.id)

        # Đặt sẵn 1 bom khác sâu trong deck (không được lộ bởi Clairvoyance)
        other_bomb = g.debug_put_deck("explodingkitten", index=8)
        # First rút phải Exploding Kitten, Defuse, rồi đặt bom vào index 2 (#3 từ đỉnh)
        give(g, first, "defuse")
        defused_bomb = g.debug_put_deck("explodingkitten", index=0)
        g.debug_put_deck("skip", index=1)
        g.debug_put_deck("favor", index=2)
        g.draw(first)
        assert g.pending is not None and g.pending["kind"] == "pick_index"
        # Trong lúc chưa đặt xong thì cửa sổ phản ứng Clairvoyance chưa mở
        assert g.clairvoyance_window is None
        assert g.view(w1)["you"]["can_clairvoyance"] is False

        # Ngay khi first hoàn tất đặt bom -> mở cửa sổ phản ứng Clairvoyance (chưa chuyển lượt)
        g.respond(first, {"index": 2})
        assert g.pending is None
        assert g.clairvoyance_window is not None
        assert cur(g).name == first
        assert g.view(w1)["you"]["can_clairvoyance"] is True
        assert g.view(w2)["you"]["can_clairvoyance"] is True
        assert g.view(first)["you"]["can_clairvoyance"] is False
        assert g.view(w1)["clairvoyance_window"]["you_can_act"] is True

        # Nhiều người cùng bấm Clairvoyance trên cùng 1 lần đặt bom:
        # w1 kích hoạt (không bị Nope), sau đó cửa sổ tiếp tục mở cho w2!
        g.play_now(w1, cv1.id)
        assert g.nope is not None
        all_pass(g)
        assert g.clairvoyance_window is not None  # w2 chưa phản hồi
        assert g.view(w1)["you"]["tracked_bombs"] == [{"position": 3, "type": "explodingkitten"}]
        assert g.view(w1)["you"]["bomb_positions"] == [3]
        assert "tracked_bombs" not in g.view(first)["you"]
        assert "tracked_bombs" not in g.view(w2)["you"]

        # w2 cũng kích hoạt nhưng bị first tung Nope chặn -> w2 không được thấy, cửa sổ tự đóng & chuyển lượt
        give(g, first, "nope")
        g.play_now(w2, cv2.id)
        g.stack_nope(first)
        g.pass_nope(w1)
        g.pass_nope(w2)
        g.resolve_nope()
        assert g.clairvoyance_window is None
        assert cur(g).name == w1  # chuyển sang lượt kế tiếp bình thường
        assert "tracked_bombs" not in g.view(w2)["you"]
        assert other_bomb.id not in g.clairvoyance_targets[w1]
        assert defused_bomb.id in g.clairvoyance_targets[w1]

        # Tự động cập nhật vị trí khi có người rút bài từ đỉnh: #3 -> #2 -> #1
        g.draw(w1)
        assert g.view(w1)["you"]["tracked_bombs"] == [{"position": 2, "type": "explodingkitten"}]
        g.draw(w2)
        assert g.view(w1)["you"]["tracked_bombs"] == [{"position": 1, "type": "explodingkitten"}]

        # Tự động hủy dấu + thông báo "Vị trí bom đã bị xáo trộn" khi Shuffle
        shuf = give(g, cur(g).name, "shufflenow")
        g.play_now(cur(g).name, shuf.id)
        all_pass(g)
        assert "tracked_bombs" not in g.view(w1)["you"]
        assert "bomb_positions" not in g.view(w1)["you"]
        assert g.view(w1)["you"]["clairvoyance_lost"]["message"] == "Vị trí bom đã bị xáo trộn"
        assert any("Vị trí bom đã bị xáo trộn" in line for line in g.view(w1)["log"])

    def test_clairvoyance_imploding_first_and_pass_and_invalidations(self):
        # 1. Trigger khi kích hoạt Imploding Kitten lần 1 + bấm "Bỏ qua" tự đóng cửa sổ và chuyển lượt
        g = make_game(3)
        first, w1, w2 = g.order[0], g.order[1], g.order[2]
        cv1 = give(g, w1, "clairvoyance")
        imp = Card(id="implodingkitten.0.cv1", type="implodingkitten", variant=0, faceup=False)
        g.deck.cards.append(imp)
        g.draw(first)
        assert g.pending["data"]["reason"] == "imploding"
        g.respond(first, {"index": 1})
        assert g.clairvoyance_window is not None
        assert cur(g).name == first
        g.pass_clairvoyance(w1)
        assert g.clairvoyance_window is None
        assert cur(g).name == w1
        assert "tracked_bombs" not in g.view(w1)["you"]

        # 2. Hủy dấu khi người khác đánh Alter the Future, Swap Top and Bottom, hoặc Catomic Bomb
        for trigger in ("alter3x", "swaptopandbottom", "catomicbomb"):
            g2 = make_game(3)
            p0, p1, p2 = g2.order[0], g2.order[1], g2.order[2]
            cv = give(g2, p1, "clairvoyance")
            give(g2, p0, "defuse")
            g2.debug_put_deck("explodingkitten", index=0)
            g2.draw(p0)
            g2.respond(p0, {"index": 1})
            g2.play_now(p1, cv.id)
            all_pass(g2)
            assert g2.view(p1)["you"]["bomb_positions"] == [2]
            # p2 (không phải p1) thực hiện hành động đổi thứ tự bộ bài
            g2.turn_index = g2.order.index(p2)
            give(g2, p2, trigger)
            act(g2, p2, trigger)
            if trigger == "alter3x":
                ids = [c["id"] for c in g2.pending["data"]["cards"]]
                g2.respond(p2, {"order": list(reversed(ids))})
            assert "tracked_bombs" not in g2.view(p1)["you"]
            assert g2.view(p1)["you"]["clairvoyance_lost"]["message"] == "Vị trí bom đã bị xáo trộn"

    def test_clairvoyance_zombie_kitten_reaction_window(self):
        g = make_game(3)
        first, watcher, dead = g.order[0], g.order[1], g.order[2]
        g.players[dead].alive = False
        g.players[first].hand = [c for c in g.players[first].hand if c.type != "defuse"]
        give(g, first, "zombiekitten")
        cv = give(g, watcher, "clairvoyance")
        g.debug_put_deck("explodingkitten", index=0)

        g.draw(first)
        g.respond(first, {"value": True})
        assert g.pending["data"]["reason"] == "zombie"
        g.respond(first, {"index": 0})
        # Mở cửa sổ Clairvoyance trước khi sang bước chọn người hồi sinh
        assert g.clairvoyance_window is not None
        g.play_now(watcher, cv.id)
        all_pass(g)
        assert g.clairvoyance_window is None
        assert g.view(watcher)["you"]["tracked_bombs"] == [{"position": 1, "type": "explodingkitten"}]
        # Sau khi cửa sổ Clairvoyance đóng -> tiếp tục bước hồi sinh của Zombie Kitten
        assert g.pending is not None and g.pending["data"]["reason"] == "revive"
        g.respond(first, {"player": dead})
        assert g.players[dead].alive is True

    def test_bury_and_defuse_log_one_based_positions_while_protocol_is_zero_based(self):
        g = make_game(2)
        first, other = g.order[0], g.order[1]
        top_card = g.debug_put_deck("skip", index=0)
        give(g, first, "bury")
        act(g, first, "bury")
        assert g.pending["kind"] == "pick_index"
        assert g.pending["data"]["min"] == 0
        # index 0 = đỉnh (#1 từ đỉnh)
        g.respond(first, {"index": 0})
        assert g.deck.peek(1)[0].id == top_card.id
        assert any("#1" in line for line in g.view(first)["log"])
        assert not any("#1" in line for line in g.view(other)["log"])

    def test_digdeeper_keep(self):
        g = make_game(2)
        first = cur(g).name
        give(g, first, "digdeeper")
        put_top_safe(g, "skip")
        dug_type = g.deck.peek(1)[0].type
        act(g, first, "digdeeper")
        assert g.pending["kind"] == "yes_no"
        g.respond(first, {"value": True})
        assert find_hand(g, first, dug_type) is not None

    def test_raisingheck_bottom_to_top(self):
        g = make_game(2)
        first = cur(g).name
        give(g, first, "raisingheck")
        bottom_type = g.deck.cards[0].type
        act(g, first, "raisingheck")
        g.respond(first, {"value": False})  # không giữ -> lên đỉnh
        assert g.deck.peek(1)[0].type == bottom_type

    def test_catomicbomb_stacks_bombs_on_top(self):
        g = make_game(3)
        first = cur(g).name
        give(g, first, "catomicbomb")
        act(g, first, "catomicbomb")
        n_bombs = sum(1 for c in g.deck.cards if c.type in ("explodingkitten", "implodingkitten"))
        assert all(c.type in ("explodingkitten", "implodingkitten")
                   for c in g.deck.peek(n_bombs))


# ---------- combo & trộm bài ----------


class TestComboSteal:
    def test_pair_steal_from_hand(self):
        g = make_game(2)
        first, other = cur(g).name, g.order[1]
        give(g, first, "cat", 0)
        give(g, first, "cat", 0)
        g.stash = []  # cạn vương miện để trộm thẳng vào tay
        target_card = give(g, other, "favor")
        before = len(g.players[other].hand)
        g.play_combo(first, "pair", hand_ids(g, first)[-2:])
        all_pass(g)
        assert g.pending["kind"] == "pick_player"
        g.respond(first, {"player": other})
        assert g.pending["kind"] == "pick_card"  # kẻ trộm chọn úp trong tay victim
        pos = g.players[other].hand.index(target_card)
        g.respond(first, {"position": pos})
        assert target_card in g.players[first].hand
        assert len(g.players[other].hand) == before - 1

    def test_pair_with_feral_wildcard(self):
        g = make_game(2)
        first, other = cur(g).name, g.order[1]
        stash_size = len(g.stash)
        give(g, first, "cat", 5)
        give(g, first, "feralcat", 0)
        give(g, other, "nope")
        g.play_combo(first, "pair", hand_ids(g, first)[-2:])
        all_pass(g)
        g.respond(first, {"player": other})
        # victim có tay: kẻ trộm chọn úp 1 lá — stash nguyên vẹn
        assert g.pending["kind"] == "pick_card"
        g.respond(first, {"position": 0})
        assert len(g.stash) == stash_size
        assert len(g.players[first].hand) > 0

    def test_pair_empty_nonwearer_no_steal(self):
        g = make_game(2)
        first, other = cur(g).name, g.order[1]
        give(g, first, "cat", 7)
        give(g, first, "feralcat", 1)
        g.players[other].hand = []  # victim hết tay và không đội crown: không trộm được
        stash_size = len(g.stash)
        g.play_combo(first, "pair", hand_ids(g, first)[-2:])
        all_pass(g)
        assert g.pending is None
        assert len(g.stash) == stash_size
        assert any("Không có ai để ăn trộm" in m for m in g.log)

    def test_three_calls_named_card(self):
        g = make_game(2)
        first, other = cur(g).name, g.order[1]
        give(g, first, "cat", 10)
        give(g, first, "cat", 10)
        give(g, first, "feralcat", 0)
        named = give(g, other, "cat", 14)
        g.play_combo(first, "three", hand_ids(g, first)[-3:])
        all_pass(g)
        g.respond(first, {"player": other})
        assert g.pending["kind"] == "input_card"
        assert g.pending["owner"] == first  # kẻ trộm tự nhập tên bài
        g.respond(first, {"text": "cat"})
        assert find_hand(g, first, "cat") is not None
        # victim đã mất lá cat đó
        assert named not in g.players[other].hand

    def test_combo_needs_same_type(self):
        g = make_game(2)
        first = cur(g).name
        give(g, first, "cat", 0)
        give(g, first, "skip")
        with pytest.raises(GameError):  # mèo + action không thành combo
            g.play_combo(first, "pair", hand_ids(g, first)[-2:])

    def test_combo_rejects_different_cat_variants(self):
        g = make_game(2)
        first = cur(g).name
        c1 = give(g, first, "cat", 23)
        c2 = give(g, first, "cat", 24)
        feral = give(g, first, "feralcat", 0)
        with pytest.raises(GameError):  # 2 lá cat khác loại (khác variant)
            g.play_combo(first, "pair", [c1.id, c2.id])
        with pytest.raises(GameError):  # 2 lá cat khác loại + feralcat cũng không hợp lệ
            g.play_combo(first, "three", [c1.id, c2.id, feral.id])
        # Cùng loại mèo (cùng variant) hoặc 1 cat + feralcat vẫn hợp lệ
        c1_dup = give(g, first, "cat", 23)
        g.play_combo(first, "pair", [c1.id, c1_dup.id])
        all_pass(g)
        assert g.pending is not None and g.pending["kind"] == "pick_player"

    def test_five_different_cats_picks_card_from_discard(self):
        g = make_game(2)
        first = cur(g).name
        target = give(g, first, "defuse")
        g.players[first].hand.remove(target)
        g.grave.append(target)

        cats = [give(g, first, "cat", v) for v in (0, 2, 5, 7, 10)]
        cat_ids = [c.id for c in cats]
        g.play_combo(first, "five", cat_ids)
        all_pass(g)

        assert g.pending is not None
        assert g.pending["kind"] == "pick_card"
        assert g.pending["owner"] == first
        assert g.pending["data"]["source"] == "discard_pile"
        offered_ids = {c["id"] for c in g.pending["data"]["cards"]}
        assert target.id in offered_ids
        assert not (offered_ids & set(cat_ids))  # 5 lá vừa đánh không được nằm trong danh sách nhặt

        g.respond(first, {"card_id": target.id})
        assert g.pending is None
        assert target in g.players[first].hand
        assert target not in g.grave
        for c in cats:
            assert c in g.grave

    def test_five_combo_with_feral_and_mixed_cards(self):
        # 4 mèo khác hình + 1 Feral Cat
        g = make_game(2)
        first = cur(g).name
        prize = give(g, first, "attack2x")
        g.players[first].hand.remove(prize)
        g.grave.append(prize)

        cards = [
            give(g, first, "cat", 0),
            give(g, first, "cat", 1),
            give(g, first, "cat", 2),
            give(g, first, "cat", 3),
            give(g, first, "feralcat", 0),
        ]
        g.play_combo(first, "five", [c.id for c in cards])
        all_pass(g)
        assert g.pending["data"]["source"] == "discard_pile"
        g.respond(first, {"card_id": prize.id})
        assert prize in g.players[first].hand

        # 5 lá kết hợp action + cat khác nhau
        g2 = make_game(2)
        p2 = cur(g2).name
        prize2 = give(g2, p2, "favor")
        g2.players[p2].hand.remove(prize2)
        g2.grave.append(prize2)
        mixed = [
            give(g2, p2, "skip"),
            give(g2, p2, "shuffle"),
            give(g2, p2, "seethefuture3x"),
            give(g2, p2, "cat", 0),
            give(g2, p2, "cat", 5),
        ]
        g2.play_combo(p2, "five", [c.id for c in mixed])
        all_pass(g2)
        g2.respond(p2, {"card_id": prize2.id})
        assert prize2 in g2.players[p2].hand

    def test_five_combo_rejects_duplicates_bombs_empty_discard_and_invalid_pick(self):
        g = make_game(2)
        first = cur(g).name

        # Chồng bài bỏ rỗng (hoặc chỉ toàn bom) -> từ chối, không trừ bài trên tay
        bomb_grave = give(g, first, "explodingkitten", 0)
        g.players[first].hand.remove(bomb_grave)
        g.grave = [bomb_grave]
        five_cats = [give(g, first, "cat", v) for v in (0, 1, 2, 3, 4)]
        with pytest.raises(GameError):
            g.play_combo(first, "five", [c.id for c in five_cats])
        assert all(c in g.players[first].hand for c in five_cats)

        # Thêm lá hợp lệ vào chồng bài bỏ để kiểm tra các rule khác
        prize = give(g, first, "skip")
        g.players[first].hand.remove(prize)
        g.grave.append(prize)

        # Trùng hình mèo
        dup_cats = [give(g, first, "cat", v) for v in (10, 10, 11, 12, 13)]
        with pytest.raises(GameError):
            g.play_combo(first, "five", [c.id for c in dup_cats])

        # Trùng loại action
        dup_act = [
            give(g, first, "reverse"),
            give(g, first, "reverse"),
            give(g, first, "cat", 5),
            give(g, first, "cat", 6),
            give(g, first, "cat", 7),
        ]
        with pytest.raises(GameError):
            g.play_combo(first, "five", [c.id for c in dup_act])

        # Chứa bom trong 5 lá
        bomb_hand = give(g, first, "implodingkitten", 0)
        with pytest.raises(GameError):
            g.play_combo(first, "five", [bomb_hand.id] + [c.id for c in five_cats[:4]])

        # Nhặt nhầm 1 trong 5 lá vừa đánh hoặc nhặt bom -> raise GameError và giữ nguyên pending
        g.play_combo(first, "five", [c.id for c in five_cats])
        all_pass(g)
        assert g.pending is not None
        with pytest.raises(GameError):
            g.respond(first, {"card_id": five_cats[0].id})
        with pytest.raises(GameError):
            g.respond(first, {"card_id": bomb_grave.id})
        assert g.pending is not None
        g.respond(first, {"card_id": prize.id})
        assert prize in g.players[first].hand

    def test_five_combo_noped_cancels_discard_pick(self):
        g = make_game(2)
        first, other = cur(g).name, g.order[1]
        prize = give(g, first, "defuse")
        g.players[first].hand.remove(prize)
        g.grave.append(prize)
        give(g, other, "nope")
        cats = [give(g, first, "cat", v) for v in (0, 2, 5, 7, 10)]
        g.play_combo(first, "five", [c.id for c in cats])
        g.stack_nope(other)
        all_pass(g)
        assert g.pending is None
        assert prize in g.grave
        assert all(c in g.grave for c in cats)

    def test_five_combo_dead_pending_auto_resolves(self):
        g = make_game(3)
        first = cur(g).name
        prize = give(g, first, "skip")
        g.players[first].hand.remove(prize)
        g.grave.append(prize)
        cats = [give(g, first, "cat", v) for v in (0, 1, 2, 3, 4)]
        g.play_combo(first, "five", [c.id for c in cats])
        all_pass(g)
        assert g.pending["kind"] == "pick_card"
        assert g.pending["data"]["source"] == "discard_pile"
        g.players[first].alive = False
        assert g.auto_resolve_dead_pending() is True
        assert g.pending is None
        assert prize in g.players[first].hand

    def test_receive_bomb_kills_without_defuse(self):
        g = make_game(2)
        first, other = cur(g).name, g.order[1]
        # victim không có defuse -> nhận bomb phải chết ngay
        g.players[other].hand = [c for c in g.players[other].hand if c.type != "defuse"]
        bomb = give(g, first, "explodingkitten", 0)
        g.players[first].hand.remove(bomb)
        g._receive_card(g.players[other], bomb)
        assert not g.players[other].alive

    def test_receive_bomb_defuse_saves(self):
        g = make_game(2)
        first, other = cur(g).name, g.order[1]
        bomb = give(g, first, "explodingkitten", 0)
        g.players[first].hand.remove(bomb)
        give(g, other, "defuse", 0)
        g._receive_card(g.players[other], bomb)
        # còn sống, đang chờ chèn bom -> pending pick_index
        assert g.players[other].alive
        assert g.pending["kind"] == "pick_index"


# ---------- hiệu ứng lên người ----------


class TestPlayerEffects:
    def test_curse_blinds_target(self):
        g = make_game(2)
        first, other = cur(g).name, g.order[1]
        give(g, first, "curseofthecatbutt")
        play_type(g, first, "curseofthecatbutt")
        all_pass(g)
        assert g.pending["kind"] == "pick_player"
        g.respond(first, {"player": other})
        assert g.players[other].blind
        real_ids = {c.id for c in g.players[other].hand}
        real_types = {c.type for c in g.players[other].hand}
        blind_hand = g.view(other)["you"]["hand"]
        assert blind_hand == [
            {"id": f"blind.{i}", "type": "hidden", "variant": 0, "blind_index": i}
            for i in range(len(g.players[other].hand))
        ]
        assert all(c["id"] not in real_ids and c["type"] not in real_types for c in blind_hand)

    def test_blind_random_play_and_cure(self):
        g = make_game(2)
        first, other = cur(g).name, g.order[1]
        g.players[other].blind = True
        force_turn(g, other)
        assert cur(g).blind
        g.draw(other)  # rút thành công -> khỏi mù
        assert not g.players[other].blind

    def test_blind_draw_bomb_must_pick_blindly_until_defuse(self):
        g = make_game(3)
        first = cur(g).name
        p = g.players[first]
        p.blind = True
        cat = Card(id="cat.0.bd1", type="cat", variant=0)
        df = Card(id="defuse.0.bd2", type="defuse", variant=0)
        p.hand = [cat, df]
        bomb = g.debug_put_deck("explodingkitten", index=0)

        g.draw(first)
        # Không được tự động defuse: phải mở pending chọn lá úp
        assert g.pending is not None
        assert g.pending["kind"] == "pick_card"
        assert g.pending["owner"] == first
        assert g.pending["data"]["source"] == "own_hand"
        assert g.pending["data"]["reason"] == "blind_defuse"
        assert p.blind is True
        assert p.alive is True

        # Chọn trượt trúng Cat -> bỏ xuống grave, mất hiệu lực, tiếp tục chọn
        g.respond(first, {"card_id": "blind.0"})
        assert cat in g.grave
        assert p.alive is True and p.blind is True
        assert g.pending["kind"] == "pick_card"
        assert g.pending["data"]["reason"] == "blind_defuse"
        assert g.pending["data"]["last_wasted"] == "Cat"

        # Chọn trúng Defuse (giờ ở blind.0) -> cứu sống, gỡ blind, cho chọn vị trí chèn bom
        g.respond(first, {"card_id": "blind.0"})
        assert df in g.grave
        assert p.alive is True
        assert p.blind is False
        assert g.pending["kind"] == "pick_index"
        assert g.pending["data"]["reason"] == "defuse"
        g.respond(first, {"index": 0})
        assert g.pending is None
        assert g.deck.peek(1)[0].id == bomb.id

    def test_blind_draw_bomb_picking_skip_or_superskip_explodes_immediately(self):
        for fatal_type in ("skip", "superskip", "personalattack3x"):
            g = make_game(3)
            first = cur(g).name
            p = g.players[first]
            p.blind = True
            fatal = Card(id=f"{fatal_type}.0.bd", type=fatal_type, variant=0)
            df = Card(id="defuse.0.bd", type="defuse", variant=0)
            p.hand = [fatal, df]
            g.debug_put_deck("explodingkitten", index=0)

            g.draw(first)
            assert g.pending["data"]["reason"] == "blind_defuse"
            g.respond(first, {"card_id": "blind.0"})
            assert p.alive is False
            assert fatal in g.grave
            assert g.pending is None

    def test_blind_draw_bomb_running_out_of_cards_explodes(self):
        g = make_game(3)
        first = cur(g).name
        p = g.players[first]
        p.blind = True
        cat = Card(id="cat.0.empty", type="cat", variant=0)
        p.hand = [cat]
        g.debug_put_deck("explodingkitten", index=0)

        g.draw(first)
        assert g.pending["data"]["reason"] == "blind_defuse"
        g.respond(first, {"card_id": "blind.0"})
        assert cat in g.grave
        assert p.alive is False
        assert g.pending is None

    def test_blind_draw_bomb_protected_by_streaking_kitten(self):
        g = make_game(3)
        first = cur(g).name
        p = g.players[first]
        p.blind = True
        sk = Card(id="streakingkitten.0.bd", type="streakingkitten", variant=0)
        p.hand = [sk]
        bomb = g.debug_put_deck("explodingkitten", index=0)

        g.draw(first)
        assert p.alive is True
        assert p.blind is False
        assert bomb in p.hand
        assert g.pending is None

    def test_mark_reveals_one_card(self):
        g = make_game(2)
        first, other = cur(g).name, g.order[1]
        give(g, first, "mark")
        play_type(g, first, "mark")
        all_pass(g)
        g.respond(first, {"player": other})
        marked_id = g.players[other].marked_id
        assert marked_id in hand_ids(g, other)
        v = g.view(other)
        assert v["players"][g.order.index(other)]["marked"]["id"] == marked_id

    def test_mark_clears_when_left_hand(self):
        g = make_game(2)
        first, other = cur(g).name, g.order[1]
        stolen = g.players[other].hand[0]
        g.players[other].marked_id = stolen.id
        g.stash = []
        g._steal_pick(cur(g), other)  # kẻ trộm chọn úp lá bị lấy
        pos = g.players[other].hand.index(stolen)
        g.respond(cur(g).name, {"position": pos})
        assert g.players[other].marked_id is None

    def test_blind_as_a_bat_variant_display_and_fuzzy_match(self):
        from server.engine.cards import card_display_name

        assert card_display_name("curseofthecatbutt", 0) == "Curse of the Cat Butt"
        assert card_display_name("curseofthecatbutt", 1) == "Blind As A Bat"
        g = make_game(2)
        first, victim = cur(g).name, g.order[1]
        assert g._fuzzy_type("Blind As A Bat") == "curseofthecatbutt"
        give(g, first, "curseofthecatbutt", variant=1)
        play_type(g, first, "curseofthecatbutt")
        all_pass(g)
        g.respond(first, {"player": victim})
        assert g.players[victim].blind is True
        assert any("Blind As A Bat" in line for line in g.log)

    def test_illtake_intercepts_next_draw(self):
        g = make_game(3)
        first, other, third = cur(g).name, g.order[1], g.order[2]
        give(g, first, "illtakethat")
        play_type(g, first, "illtakethat")  # không nope được nên hỏi mục tiêu ngay
        g.respond(first, {"player": other})
        assert g.players[other].illtake_by == first
        put_top_safe(g, "skip")
        g.draw(first)  # first rút lá an toàn để hết lượt
        assert cur(g).name == other
        put_top_safe(g, "seethefuture3x")
        drawn_id = g.deck.peek(1)[0].id
        g.draw(other)  # other rút — thấy lá vừa rút trước khi chuyển cho first
        assert find_hand(g, first, "seethefuture3x") is not None
        assert cur(g).name == third  # other kết thúc lượt bình thường
        # Người rút thấy rõ lá bài vừa rút qua private peek và private log
        other_view = g.view(other)
        assert other_view["you"].get("peek") and other_view["you"]["peek"][0]["id"] == drawn_id
        assert other_view["you"].get("peek_meta", {}).get("source") == "illtakethat"
        assert other_view["you"].get("peek_meta", {}).get("from") == first
        assert any("See the Future 3x" in line and first in line for line in other_view["log"])
        # Người thứ 3 không bị lộ lá bài đã chuyển
        third_view = g.view(third)
        assert "peek" not in third_view["you"]
        assert not any("See the Future 3x" in line for line in third_view["log"])
        assert not any("seethefuture3x" in str(ev) for ev in third_view["fx_events"])

    def test_illtake_blind_drawer_sees_card_and_unblinds(self):
        g = make_game(2)
        first, other = cur(g).name, g.order[1]
        g.players[other].illtake_by = first
        g.players[other].blind = True
        g.players[first].blind = True
        g.turn_index = g.order.index(other)
        put_top_safe(g, "attack2x")
        drawn_id = g.deck.peek(1)[0].id

        g.draw(other)
        assert g.players[other].blind is False  # hết blind sau khi rút thành công
        assert g.players[first].blind is True   # người đặt bẫy vẫn giữ trạng thái blind
        assert find_hand(g, first, "attack2x") is not None
        other_view = g.view(other)
        assert other_view["you"].get("peek") and other_view["you"]["peek"][0]["id"] == drawn_id
        assert any("Attack 2x" in line for line in other_view["log"])
        # Người đặt bẫy đang mù thì không bị lộ tên lá qua log riêng
        assert not any("Attack 2x" in line for line in g.view(first)["log"])

    def test_illtake_blind_drawer_sees_intercepted_bomb_and_unblinds(self):
        g = make_game(2)
        first, other = cur(g).name, g.order[1]
        g.players[other].illtake_by = first
        g.players[other].blind = True
        g.turn_index = g.order.index(other)
        give(g, first, "defuse")
        bomb = g.debug_put_deck("explodingkitten", index=0)

        g.draw(other)
        assert g.players[other].blind is False
        other_view = g.view(other)
        assert other_view["you"].get("peek") and other_view["you"]["peek"][0]["id"] == bomb.id
        assert other_view["you"].get("peek_meta", {}).get("source") == "illtakethat"
        assert g.pending is not None and g.pending["owner"] == first

    def test_favor_transfer(self):
        g = make_game(2)
        first, other = cur(g).name, g.order[1]
        give(g, first, "favor")
        play_type(g, first, "favor")
        all_pass(g)
        g.respond(first, {"player": other})
        assert g.pending["owner"] == other
        cid = hand_ids(g, other)[0]
        before = len(g.players[other].hand)
        g.respond(other, {"card_id": cid})
        assert len(g.players[other].hand) == before - 1

    def test_potluck_to_top_of_deck(self):
        g = make_game(3)
        first = cur(g).name
        others = [n for n in g.order if n != first]
        for o in others:
            give(g, o, "skip")
        give(g, first, "potluck")
        play_type(g, first, "potluck")
        all_pass(g)
        # mỗi người khác (theo thứ tự chain) lần lượt pick_card
        for _ in range(len(others)):
            owner = g.pending["owner"]
            g.respond(owner, {"card_id": hand_ids(g, owner)[-1]})
        assert g.deck.peek(1)[0].type == "skip"  # lá cuối đặt lên đỉnh

    def test_reverse_two_players_like_skip(self):
        g = make_game(2)
        first = cur(g).name
        give(g, first, "reverse")
        act(g, first, "reverse")
        assert cur(g).name != first


# ---------- anytime ----------


class TestAnytime:
    def test_shufflenow_out_of_turn(self):
        g = make_game(3)
        waiter = g.order[(g.turn_index + 1) % 3]
        give(g, waiter, "shufflenow")
        n = g.deck.size()
        g.play_now(waiter, find_hand(g, waiter, "shufflenow").id)
        if g.nope is not None:  # window mở với người khác alive
            all_pass(g)
        assert g.deck.size() == n
        assert cur(g).name != waiter  # không ăn lượt của ai

    def test_feedthedead_revival(self):
        g = make_game(3)
        dead = g.order[2]
        g.players[dead].alive = False
        giver = g.order[1]
        actor = cur(g).name
        give(g, giver, "favor")  # thẻ để dâng
        give(g, actor, "feedthedead")
        g.play_now(actor, find_hand(g, actor, "feedthedead").id)
        if g.nope is not None:
            all_pass(g)
        assert g.pending["kind"] == "pick_player"
        g.respond(actor, {"player": dead})
        # giver phải dâng thẻ
        assert g.pending["owner"] == giver
        g.respond(giver, {"card_id": hand_ids(g, giver)[-1]})
        assert g.players[dead].alive
        assert len(g.players[dead].hand) >= 1


# ---------- playmat: godcat/devilcat/armageddon ----------


class TestPlaymat:
    def test_devilcat_goes_to_playmat(self):
        g = make_game(2)
        first = cur(g).name
        give(g, first, "devilcat")
        play_type(g, first, "devilcat")
        assert any(e["card"]["type"] == "devilcat" for e in g.playmat)

    def test_armageddon_requires_kitten_on_mat(self):
        g = make_game(2)
        first = cur(g).name
        give(g, first, "armageddon")
        with pytest.raises(GameError):
            play_type(g, first, "armageddon")

    def test_godcat_as_any_card(self):
        g = make_game(2)
        first = cur(g).name
        give(g, first, "godcat")
        act(g, first, "godcat", as_type="shuffle")
        assert any(e["card"]["type"] == "godcat" for e in g.playmat)

    def test_godcat_banned_targets(self):
        from server.engine.cards import GODCAT_BANNED
        for banned in ("nope", "explodingkitten", "godcat"):
            assert banned in GODCAT_BANNED

    def test_armageddon_runs_all_alive(self):
        g = make_game(3)
        first = cur(g).name
        other = g.order[1]
        give(g, first, "devilcat")
        play_type(g, first, "devilcat")  # không nope được
        give(g, first, "godcat")
        act(g, first, "godcat", as_type="skip")
        force_turn(g, first)
        give(g, first, "armageddon")
        play_type(g, first, "armageddon")
        all_pass(g)
        g.respond(first, {"player": other})
        g.respond(other, {"value": True})
        # cả hai lá rời playmat để chia úp, Devilcat quay lại, Godcat vào tay một người
        assert sum(1 for e in g.playmat if e["card"]["type"] == "devilcat") == 1
        assert any(find_hand(g, name, "godcat") is not None for name in (first, other))
        assert g.pending is None


# ---------- barking / clone / misc ----------


class TestMisc:
    def test_barking_faces_down_when_alone(self):
        g = make_game(3)
        first = cur(g).name
        give(g, first, "barkingkitten")
        play_type(g, first, "barkingkitten")
        assert any(c.type == "barkingkitten" for c in cur(g).faceup)
        assert g.phase == "playing"

    def test_barking_pair_forces_defuse_or_death(self):
        g = make_game(3)
        first, other = cur(g).name, g.order[1]
        give(g, first, "barkingkitten")
        give(g, other, "barkingkitten", 1)
        has_defuse = find_hand(g, other, "defuse") is not None
        play_type(g, first, "barkingkitten")
        if g.pending:  # cả đôi ở tay actor: chọn mục tiêu
            g.respond(first, {"player": other})
        if has_defuse:
            assert g.players[other].alive
        else:
            assert not g.players[other].alive

    def test_clone_mimics_beneath(self):
        from server.engine.cards import Card
        g = make_game(2)
        first = cur(g).name
        give(g, first, "clone")
        shuf = Card(id="shuffle.9.9", type="shuffle", variant=9)
        g.grave.append(shuf)  # beneath = shuffle
        act(g, first, "clone")
        assert any("Clone hóa thành Shuffle" in m for m in g.log)
        assert any("Deck được xáo." in m for m in g.log)

    def test_graverobber_needs_dead(self):
        g = make_game(2)
        first = cur(g).name
        give(g, first, "graverobber")
        with pytest.raises(GameError):
            play_type(g, first, "graverobber")

    def test_graverobber_auto_random_multiple_dead_and_dead_pending_safety(self):
        g = make_game(4)
        first, d1, d2 = g.order[0], g.order[2], g.order[3]
        g.players[d1].alive = False
        g.players[d2].alive = False
        c1 = Card(id="favor.0.gr1", type="favor", variant=0)
        god1 = Card(id="godcat.0.gr1", type="godcat", variant=0)
        sk2 = Card(id="streakingkitten.0.gr2", type="streakingkitten", variant=0)
        ek2 = Card(id="explodingkitten.0.gr2", type="explodingkitten", variant=0)
        g.players[d1].hand = [god1, c1]
        g.players[d2].hand = [sk2, ek2]
        deck_before = g.deck.size()

        give(g, first, "graverobber")
        act(g, first, "graverobber")
        assert g.pending is None
        assert g.deck.size() == deck_before + 2
        assert god1 in g.players[d1].hand and c1 not in g.players[d1].hand
        assert len(g.players[d2].hand) == 1

        # Trường hợp người chết đang giữ pending revive (vd ngắt kết nối giữa chừng) -> auto_resolve_dead_pending giải phóng
        ftd = give(g, d1, "feedthedead")
        g.play_now(d1, ftd.id)
        all_pass(g)
        assert g.pending is not None and g.pending["owner"] == d1
        assert g.auto_resolve_dead_pending(include_revive=True) is True
        assert g.pending is None or g.pending["owner"] != d1

    def test_towerofpower_returns_to_deck(self):
        g = make_game(2)
        first = cur(g).name
        stash_before = len(g.stash)
        give(g, first, "towerofpower")
        act(g, first, "towerofpower")
        assert g.tower_wearer == first
        assert len(g.stash) == stash_before  # stash ở yên trong crown, không vào tay
        assert any(c.type == "towerofpower" for c in g.deck.cards)

    def test_view_shape(self):
        g = make_game(3)
        me = g.order[0]
        v = g.view(me)
        for key in ("phase", "you", "players", "deck_count", "stash_count", "grave_top",
                    "revealed", "playmat", "turn", "pending", "log"):
            assert key in v
        assert v["you"]["name"] == me
        assert len(v["players"]) == 3

    def test_error_preserves_pending(self):
        g = make_game(2)
        first = cur(g).name
        put_top_safe(g, "explodingkitten")
        g.draw(first)
        other = g.order[1]
        snap_owner = g.pending["owner"]
        with pytest.raises(GameError):  # sai owner -> lỗi, pending giữ nguyên
            g.respond(other, {"index": 0})
        assert g.pending["owner"] == snap_owner

    def test_meta_has_45_types(self):
        assert len(CARD_META) >= 45
        assert CARD_META["feralcat"]["wild_cat"] is True


class TestLogPrivacy:
    def test_draw_log_is_private(self):
        g = make_game(2)
        first, other = cur(g).name, g.order[1]
        g.players[first].log_checked = True
        g._say(f"Bạn rút Attack", private=first)
        g._say("Một sự kiện công khai")
        view_other = g.view(other)["log"]
        view_first = g.view(first)["log"]
        # người khác không thấy dòng rút riêng tư
        assert not any("Bạn rút Attack" in m for m in view_other)
        # người rút thấy nó
        assert any("Bạn rút Attack" in m for m in view_first)
        # cả hai cùng thấy dòng công khai
        assert any("công khai" in m for m in view_other)
        assert any("công khai" in m for m in view_first)
