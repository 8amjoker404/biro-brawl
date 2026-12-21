# Biro Brawl playtest

[Main menu](home.jpg) · [Desktop carousel](carousel.jpg) · [Phone carousel](phone.jpg) · [Two-session casual duel](online.jpg)

The original Quit and result actions shared a destination. Quit now clears the active match and opens Home. Ladder Back opens History. Practice remembers its entry page. Only a first ladder clear pays out. Practice can still earn reputation in a fresh match. Immediate rematches after a paid win cannot claim it again.

## Chrome captures

Chrome ran the menu at 1152 × 760 and the computer matches at 390 × 844 with reduced motion. The tests used the precision controls, deliberately shooting backwards to exercise elimination and loss handling. Trick Shot used three different contact offsets to win. These runs check completed match flows. They do not measure human difficulty or animation quality.

| Mode | Desk | Result | Seeded simulation turns |
|---|---|---|---:|
|Classic Duel|[Play](mode-0.jpg)|[Defeat](end-0.jpg)|36|
|Extreme Rules|[Play](mode-1.jpg)|[Defeat](end-1.jpg)|59|
|Squad Battle|[Play](mode-2.jpg)|[Defeat](end-2.jpg)|25|
|Ink Break|[Play](mode-3.jpg)|[Defeat](end-3.jpg)|6|
|Survival Rally|[Play](mode-4.jpg)|[Defeat](end-4.jpg)|54|
|Battle Royale|[Play](mode-5.jpg)|[Defeat](end-5.jpg)|25|
|King of the Desk|[Play](mode-6.jpg)|[Defeat](end-6.jpg)|18|
|Trick Shot|[Play](mode-7.jpg)|[Victory](end-7.jpg)|3|
|Sudden Death|[Play](mode-8.jpg)|[Defeat](end-8.jpg)|18|
|Mystery Battle|[Play](mode-9.jpg)|[Defeat](end-9.jpg)|19|

The last column comes from separate seeded CPU-versus-CPU runs using the shared rules. Classic Duel and Sudden Death reached the 18-shot centre tiebreak in these runs. Squad and Royale now remove the outermost survivor after nine flicks and every four thereafter. The HUD counts down to that event. King uses a six-shot defence limit. Survival requires ten victories in a row. The recorded run ended earlier on a loss.

## Visual review and coverage

The supplied reference keeps the timber desk visible behind compact controls. The new home screen groups illustrated Story and Online cards on the left, leaving the classroom and pens visible. The carousel dims adjacent posters. After reviewing the phone capture, the arrow sizing and practice control were adjusted. The six-pen view turns the desk lengthwise on narrow screens. It trades the reference's close-up pen detail for visibility of every competitor. The online view now labels the opposing pen by player name.

Chrome exercised the Ladder back path, Quit Match, the ten setup sequences and the Sudden Death replay. The reward regression supplies two winning scores to the real Story UI and checks the saved rank, equipped pen, inventory, coins and reputation. Two separate Chrome sessions joined Casual, transferred a turn and tested a forfeit. Separate HTTP clients completed Ranked, checked queue isolation, rejected out-of-turn and duplicate shots and verified rating changes.
