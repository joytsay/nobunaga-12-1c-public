// Release notes shown when the menu version tag is pressed.
// Each entry is the release commit message (git log -1 --format=%B vX.Y.Z), newest first.
export const changelog=[
 {version:'0.0.27',title:'v0.0.27: balance fixes, touch skill wheel, landscape, faster attacks, changelog',body:`- Balance (player and AI feedback):
  - The yellow cross (attribute bonus) opens only once every unlocked skill is maxed; it now gives +70 HP, +40 MP, +3 attack per level.
  - Roast pig costs 60 gold and heals 220 + 12% HP and 80 + 10% mana.
  - Each extra skill rank cuts that skill's cooldown by 10% (up to 30%).
  - Backdoor guard: without the attacker's own soldier wave near it, the keep takes only 25% of hero damage, so rushing it alone no longer works.
- Touch skill wheel (傳說對決 style): skill circles around the attack button. Tap casts at the automatic target; drag to aim with a green range marker, release to cast, drag back to the centre to cancel.
- Landscape: on phones turned sideways the battlefield uses the full width.
- Basic attacks: the projectile leaves at the moment of release and flies faster, instead of crawling through the windup.
- Press the version tag on the main menu to read these release notes.
- Online play (NoIce): hero orders (cast, use, buy, learn) go through the same journal as movement, so casting no longer lags when everyone is moving.`},
 {version:'0.0.26',title:'v0.0.26: hero kill notices, skill particle effects, spell reverb and fire sound',body:`- Kill notice: when a hero dies the left of the field shows "‹killer› 擊敗 ‹victim›" and "‹victim› 靜養N秒" in player/team colours, with a kill sound.
- Skill visuals: a particle layer under each skill: flames, dark clouds, lightning flash, healing motes, dust.
- Sound: spell sounds get a hall reverb; main fire skills use a new roaring-fire sound.`},
 {version:'0.0.25',title:'v0.0.25: Warcraft III mouse/keyboard controls, mirrored minimap, minimap camera drag',body:`- Keyboard-and-mouse mode: left click selects (yellow ring and HP card), right click moves or attacks. W/E/R/T enter targeting for skills with a range (left click target, right click cancels); A attack, S/H stop, O skill book, numpad 7/8/4 items. A/S/D no longer drive the hero.
- Unit-target casts: a clicked enemy is used when in reach, otherwise the host refuses with 目標超出施放距離.
- 聯合軍 sees the minimap and full-map view turned half a turn so its keep is always bottom left.
- Minimap: click sends the hero, drag pans the camera, release returns.
- Guide controls section updated. Touch mode unchanged.`},
 {version:'0.0.24',title:'v0.0.24: skill range markers, top-right version tag, shorter guide',body:`- Skills show green range markers like the tower range ring: a circle for ranged skills, a filled circle where an area skill lands, and a band for line skills. Shown while hovering or holding a skill and for 0.9 s after a cast.
- Main menu version tag moves to the top right; lobby buttons shift down.
- Game guide rewritten as short lists that fit without scrolling, down to 375x667 screens.`},
 {version:'0.0.23',title:'Show version v0.0.23 on main menu and loading screen',body:`- lib/version.js holds the version; package.json kept in step
- Tag at the top of the main menu and top right of the loading screen
- Fix the offline dojo export: drop React Fragment from the shop list, which the dojo's bundled engine does not export`},
 {version:'0.0.22',title:'Expand shop, fix roast pig heal, add attribute bonus and team logos',body:`- Roast pig now heals 300 + 20% max HP and 100 + 15% max mana
- Skill book gains a yellow-cross attribute bonus (10 levels, +120 HP, +60 MP, +5 attack each) so leftover points can be spent
- Shop split into consumables and permanent gear; five new gear items
- Team emblems for 織田軍, 聯合軍 and 中立 shown beside team names
- README reference link`}
]
