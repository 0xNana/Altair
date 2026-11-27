package competition

import (
	"chain"
	"testing"
)

func TestExactPayment(t *testing.T) {
	checkPayment(nil, 0)
	checkPayment(chain.Coins{{Denom: denom, Amount: 25}}, 25)
	for _, sent := range []chain.Coins{
		nil,
		{{Denom: denom, Amount: 24}},
		{{Denom: "ualt", Amount: 25}},
		{{Denom: denom, Amount: 25}, {Denom: "ualt", Amount: 1}},
	} {
		expectPanic(t, func() { checkPayment(sent, 25) })
	}
	expectPanic(t, func() { checkedAdd(maxCoin, 1) })
	if basisPoints(maxCoin, 10000) != maxCoin {
		t.Fatal("basis point calculation overflowed")
	}
}

func TestDuelOutcomes(t *testing.T) {
	for _, c := range []struct{
		name string
		joined bool
		a, b *ScoreSubmission
		winner address
		fee, creatorCredit, rivalCredit int64
	}{
		{"unmatched", false, nil, nil, "", 0, 53, 0},
		{"no-show", true, nil, nil, "", 0, 53, 53},
		{"tie", true, &ScoreSubmission{Score: 2}, &ScoreSubmission{Score: 2}, "", 0, 53, 53},
		{"forfeit", true, &ScoreSubmission{Score: 0}, nil, "alice", 10, 96, 0},
		{"rival wins", true, &ScoreSubmission{Score: 1}, &ScoreSubmission{Score: 3}, "bob", 10, 0, 96},
	} {
		d := &Duel{Stake: 53, Creator: "alice", Rival: "bob", Joined: c.joined, JoinDeadline: 100, RunDeadline: 200}
		d.CreatorScore, d.RivalScore = c.a, c.b
		if c.a == nil || c.b == nil {
			expectPanic(t, func() { d.settle(99) })
		}
		d.settle(200)
		if d.Fee != c.fee || d.Winner != c.winner ||
			d.CreatorCredit != c.creatorCredit || d.RivalCredit != c.rivalCredit {
			t.Fatal(c.name)
		}
		expectPanic(t, func() { d.claim("other") })
		if d.claim("alice") != c.creatorCredit || d.claim("bob") != c.rivalCredit || d.claim("alice") != 0 || d.settle(201) {
			t.Fatal("unexpected claim or repeated settlement")
		}
	}
}

func TestRevenueAndCarry(t *testing.T) {
	s := newSeason(1, defaultShares())
	s.Revenue.record(1001, 0)
	s.Revenue.record(0, 11)
	if s.Revenue.Realized != 1012 || s.Revenue.Allocation != 506 || s.Revenue.Retained != 506 {
		t.Fatal("revenue split must use weekly totals")
	}
	s.record("alice", ScoreSubmission{Score: 3, AcceptedAt: 1})
	s.record("bob", ScoreSubmission{Score: 2, AcceptedAt: 2})
	s.snapshot(3)
	if s.Snapshot != 506 || s.pilots["alice"].Prize != 151 || s.pilots["bob"].Prize != 91 || s.CarryOut != 264 {
		t.Fatal("missing ranks and rounding dust must roll forward")
	}
	if s.claim("alice") != 151 || s.claim("alice") != 0 || s.claim("bob") != 91 || s.Claimed != s.Reserved {
		t.Fatal("invalid prize claims")
	}
	next := newSeason(2, defaultShares())
	next.CarryIn = s.CarryOut
	next.snapshot(4)
	if next.CarryOut != 264 || next.Reserved != 0 {
		t.Fatal("empty weeks must roll the full pool")
	}
}

func TestShopAvailabilityAndOwnershipKey(t *testing.T) {
	item := &Cosmetic{StartsAt: 10, EndsAt: 20, Enabled: true}
	if item.available(9) || !item.available(10) || item.available(20) {
		t.Fatal("incorrect availability boundary")
	}
	item.Enabled = false
	if item.available(11) || purchaseKey("alice", 12) == purchaseKey("bob", 12) {
		t.Fatal("incorrect item availability or ownership key")
	}
}

func TestDuelProofBindsChainPilotAndScore(t *testing.T) {
	publicKey := "ffd574292c7f4a5a821b639ff05c25f790fb7f7bbf485ffffbdfbd6d7b424590"
	proof := "9d1d2705837cb0c8c5191c126dee8b94f0ab2e9eb85a6da8defd199e538335d3de7d7edc8a4046dd47a0a03eb8f81e8932007c63f1c2a00930e462854bae9806"
	pilot := address("g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5")
	digest := "abababababababababababababababababababababababababababababababab"
	path := "gno.land/r/altair/competition"
	message := duelMessage("onyx-1", path, pilot, 1, 88, ruleset, 550, digest, 1000)
	if !validProof(publicKey, message, proof) {
		t.Fatal("expected the independently signed verifier fixture to pass")
	}
	for _, invalid := range []string{
		duelMessage("dev", path, pilot, 1, 88, ruleset, 550, digest, 1000),
		duelMessage("onyx-1", path, "other", 1, 88, ruleset, 550, digest, 1000),
		duelMessage("onyx-1", path, pilot, 2, 88, ruleset, 550, digest, 1000),
		duelMessage("onyx-1", path, pilot, 1, 88, ruleset, 551, digest, 1000),
	} {
		if validProof(publicKey, invalid, proof) {
			t.Fatal("altered proof payload accepted")
		}
	}
}
