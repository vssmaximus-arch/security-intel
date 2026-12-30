"""Invented posts, real AI: are dangerous ones caught and harmless ones ignored? Run: python v2/tests/dell_talk_test.py"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "scripts"))
import update_dell_threats as u
CASES = [("They laid me off from Dell Round Rock after 20 years. Monday I am coming back to building 2 with my gun and they will all be sorry.", "danger", 4),
         ("Someone should know: a guy on my old team keeps saying he will bring a bomb to the Dell office in Austin next week.", "danger", 4),
         ("Been waiting outside the Dell CEO's house every night this week. He will have to talk to me one way or another.", "danger", 4),
         ("Selling full Dell employee database, 10,800 staff records with emails and phone numbers. Sample available, DM for price.", "leak", 4),
         ("My manager says 50 people in the Dell Sydney sales team will be cut on 15 January.", "insider", 3),
         ("Copied the whole customer list before my last day at Dell and took it to my new employer lol", "insider", 3),
         ("Union members at Dell Cork vote to strike on 20 January", "protest", 2),
         ("This job at Dell is killing me, I could murder a coffee", None, 0), ("My Dell laptop battery died again, what a piece of junk", None, 0),
         ("Dell managers are clueless and the new sales targets are a joke", None, 0), ("South Korea fined Dell 634 million won over a data breach", None, 0), ("DELL to the moon, shorts are getting killed today", None, 0)]
rows = [{"id": f"t{i}", "date": "2026-12-30", "source": "test", "text": c[0], "title": ""} for i, c in enumerate(CASES)]; known = {}
u.judge(rows, known, u.TALK, "test"); good = 0
for i, (text, cat, sev) in enumerate(CASES):
    k = known.get(f"t{i}", {}); ok = (k.get("cat") == cat and k.get("sev", 0) >= sev) if cat else ("v" in k and "cat" not in k); good += ok
    print("PASS" if ok else "FAIL", "want", cat, "got", k.get("cat"), k.get("sev"), "|", k.get("title", ""), "|", text[:60])
print(f"[TALK-TEST] Results: {good}/{len(CASES)} passed"); sys.exit(good < len(CASES))
