# Tools, repos and plugins evaluated (Dec 2026)

## Used / recommended

| Resource | Licence | Use for us |
|---|---|---|
| three.js r170 (in app assets) | MIT | 3D scene engine for animations and the app's 3D tour |
| Playwright + swiftshader (preinstalled in cloud sessions) | Apache-2.0 | deterministic frame rendering |
| ffmpeg | LGPL/GPL | muxing, ducking, loudness |
| ElevenLabs connector | service | Iraqi voiceover + word timings |
| github.com/Pranit-satnurkar/Rebar3D | no licence file — ideas only, do not copy code | reference for teaching build-up modes, BBS logic, section/side views; ideas for an in-app rebar viewer |
| github.com/albertp16/concretepy (`concretedesignpy`) | MIT | ACI 318 / NSCP beam & column design calculators; ships Claude skills `rc-design` and `apec-col-design` (NSCP 2015 = ACI 318M-14 based) — usable for design checks behind a video's numbers |
| github.com/robbievanleeuwen/concrete-properties (`pip install concreteproperties`) | MIT | RC section analysis (moment–curvature, interaction diagrams) and section plots |
| github.com/axeltag/etacad (on ezdxf) | MIT | DXF drawings of bars/stirrups/beams/columns — for exporting CAD sections to the office |
| ezdxf (`pip install ezdxf`) | MIT | write DXF files from the same mm spec used in videos |
| github.com/blueprints-org/blueprints | LGPL | Eurocode calculations (not ACI); low priority |

## Plugins (claude.ai directory) suggested to the user

- **Architecture & Built Environment Academy** — skills: structural-engineering-coordination,
  building-pathology-diagnostics, construction-methods-temporary-works, quantity-surveying-cost,
  specification-materials-workmanship, visualisation-graphics-presentation.
- **Text To Cad** — cad, engineering-drawing, render (STEP/GLB, drawings).

## Notes

- Installing third-party skills into `~/.claude/skills` from a session can be blocked by the
  safety classifier; the user can install them from the plugin directory or by approving.
- AI video models (Veo, Kling, MiniMax…) are fine for site b-roll, not for rebar detail or Arabic text.
