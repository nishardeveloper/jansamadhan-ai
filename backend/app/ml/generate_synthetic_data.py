"""
Generates app/ml/data/synthetic_complaints.csv — a SYNTHETIC, template-based
demo dataset used only to train the baseline classifier shipped with this
project. It is not real citizen data. Run:

    python -m app.ml.generate_synthetic_data
"""
import csv
import random
from pathlib import Path

random.seed(42)

TEMPLATES = {
    "garbage": [
        "Garbage has not been collected from {place} for {n} days, it is piling up.",
        "Overflowing dustbin near {place} is attracting stray animals and flies.",
        "Waste dumped on the roadside at {place}, please send a cleaning crew.",
        "The community garbage bin at {place} has been overflowing since last week.",
    ],
    "pothole": [
        "There is a large pothole on the main road near {place} causing accidents.",
        "Road near {place} is badly damaged with multiple potholes after the rain.",
        "Deep pothole outside {place} is a hazard for two-wheelers.",
        "The road surface near {place} has caved in, needs urgent repair.",
    ],
    "drainage": [
        "Drain near {place} is blocked and water is flooding the street.",
        "Sewage is overflowing onto the road at {place}.",
        "Open drain at {place} is clogged with plastic waste, water is stagnant.",
        "Drainage line near {place} has been broken for {n} days.",
    ],
    "water_supply": [
        "No water supply in {place} for the last {n} days.",
        "Water pressure in {place} has been very low this week.",
        "The water pipeline near {place} is leaking and wasting water.",
        "Contaminated water is coming from the tap in {place}.",
    ],
    "streetlight": [
        "Streetlight near {place} has not been working for {n} nights.",
        "Several street lamps on the way to {place} are switched off, it is unsafe at night.",
        "The pole light outside {place} is flickering and needs replacement.",
        "Dark stretch near {place} due to a non-functional streetlight.",
    ],
    "electricity": [
        "Frequent power cuts in {place} since morning.",
        "Electric pole near {place} has exposed wiring, it is dangerous.",
        "Transformer near {place} is making a loud noise and sparking.",
        "No electricity in {place} for {n} hours now.",
    ],
    "sanitation": [
        "Public toilet near {place} is unhygienic and needs cleaning.",
        "Foul smell coming from the sanitation unit at {place}.",
        "The community toilet block in {place} has no water supply.",
        "Sanitation workers have not visited {place} in {n} days.",
    ],
    "other": [
        "Stray dogs near {place} have been aggressive towards pedestrians.",
        "Noise pollution from a construction site near {place} late at night.",
        "Illegal parking near {place} is blocking the footpath.",
        "A tree near {place} has fallen and is blocking the road.",
    ],
}

PLACES = [
    "Sector 12 park", "the main market", "Gandhi Chowk", "the bus stand",
    "block C", "the government school", "the railway crossing", "ward 7",
    "the housing society gate", "the community hall", "the vegetable market",
    "lane number 4",
]


def generate(n_per_category: int = 60):
    rows = []
    for category, templates in TEMPLATES.items():
        for _ in range(n_per_category):
            template = random.choice(templates)
            text = template.format(place=random.choice(PLACES), n=random.randint(2, 15))
            rows.append({"text": text, "category": category})
    random.shuffle(rows)
    return rows


def main():
    out_path = Path(__file__).parent / "data" / "synthetic_complaints.csv"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    rows = generate()
    with out_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["text", "category"])
        writer.writeheader()
        writer.writerows(rows)
    print(f"Wrote {len(rows)} SYNTHETIC demo rows to {out_path}")


if __name__ == "__main__":
    main()
