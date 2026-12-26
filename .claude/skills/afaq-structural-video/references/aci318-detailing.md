# Reinforced-concrete detailing facts (ACI 318-19, SI)

Iraqi practice and most Iraqi structural offices design to ACI 318; the governing document on a real
project is the approved structural drawing and the code named in it. Use these values only as
explanatory facts in videos; spacing and bar sizes in the videos are *examples*.

## Concrete cover — Table 20.5.1.3.1 (non-prestressed, cast-in-place)

| Exposure / member | Reinforcement | Min cover |
|---|---|---|
| Cast against and permanently in contact with ground (footings) | all | **75 mm** |
| Exposed to weather or in contact with ground (formed) | Ø19–Ø57 | 50 mm |
| Exposed to weather or in contact with ground (formed) | Ø16 and smaller | 40 mm |
| Not exposed: slabs, joists, walls | Ø36 and smaller | **20 mm** |
| Not exposed: beams, columns (to ties/stirrups) | primary bars, ties, stirrups | **40 mm** |

Video wording: footing «غطاء ٧٫٥ سم», beam/column «غطاء ٤ سم», slab «٢–٢٫٥ سم» (2.5 used as a common
site value above the 20 mm minimum).

## Hooks — Table 25.3.2 (stirrups, ties, hoops)

- 135° hook: straight extension **6db, not less than 75 mm** (Ø10 tie → 75 mm).
- Seismic hoops (25.3.4): 135° hooks with extension ≥ max(6db, 75 mm) engaging the longitudinal bar.

## Column ties — 25.7.2

- 25.7.2.1 vertical spacing ≤ smallest of **16 db (longitudinal)**, **48 db (tie)**, **least column dimension**.
  Example 300×300, Ø16 bars, Ø10 ties → ≤ min(256, 480, 300) = 256 mm (video mid-zone 200 mm ✓).
- 25.7.2.3 every corner bar and alternate bar laterally supported by a tie corner (≤ 135°);
  no unsupported bar farther than **150 mm clear** from a supported bar
  (300×300 with 8 bars: mid bar ≈ 70 mm clear → no cross-tie needed).
- First tie ≤ half spacing above the footing top / below the lowest beam (25.7.2.4 intent).

## Confinement near joints (seismic frames, chapter 18)

- Special moment frame columns, 18.7.5.1: length lo ≥ max(**h**, **clear height/6**, **450 mm**).
  18.7.5.3 spacing so ≤ min(b/4, 6db, so = 100 + (350 − hx)/3 with 100 ≤ so ≤ 150 mm).
- Intermediate frames, 18.4.3.3: so ≤ min(8db, 24 dtie, h/2, 300 mm) over lo; first hoop ≤ so/2 from joint face.
- Joint (beam–column) region must also contain transverse reinforcement (18.8.3 / 15.7).
Video message «الاتاري تتقارب بأطراف العمود» is correct; the exact so and lo come from the design.

## Beams

- Bottom bars at midspan resist tension from positive moment (simply supported / interior span) —
  «الحديد السفلي يقاوم الشدّ». Over supports of continuous beams the top steel is in tension.
- Spacers (سبيسر) keep the 40 mm cover to the stirrup; bars on the formwork = zero cover → corrosion.
- Min clear spacing between parallel bars (25.2.1): ≥ max(25 mm, db, 4/3 × max aggregate size).
- Stirrups near supports usually closer (shear larger there; seismic beams 18.6.4: hoops over 2h from
  the face, first hoop ≤ 50 mm, so ≤ min(d/4, 6db, 150 mm)).

## Slabs

- Two layers where required (bottom = positive moment, top = negative moment over supports); the
  top mesh must be held on chairs (كراسي) so its effective depth is kept during the pour.
- Max spacing of flexural bars in slabs (7.7.2.3 / 8.7.2.2): ≤ min(3h, 450 mm) one-way; 2h at critical
  sections of two-way slabs.
- Shrinkage & temperature steel (24.4.3.2): ρ ≥ 0.0018 (fy = 420 MPa) of gross area.

## Concrete placing and curing

- Consolidate by vibration (26.5.2.1(e) requires consolidation; internal poker vibrators are standard).
- Curing 26.5.3.1(a): keep concrete above 10 °C and **moist for at least the first 7 days** after
  placement (normal concrete) — «رشّ بالماي ٧ أيام».
- Hot-weather concreting (Iraq summers): ACI 305 — protect against rapid evaporation, cool water,
  pour early morning, start curing immediately.

## Blinding (صبة نظافة)

Not a code clause; standard practice: 50–100 mm lean concrete under footings giving a clean level
surface so spacers sit firmly and bars do not contact soil. The 75 mm cover is measured from the
footing bottom (top of blinding).
