<?php

// html:live 是這個 app 自創的標記，模型不會自己猜到，所以要靠 system prompt 說明。
const OUTPUT_CAPABILITIES_SYSTEM_PROMPT = <<<'PROMPT'
An "SVG animation" request (a bouncing ball, a loading spinner, anything
that just plays on its own with nothing to click) is a plain ```svg block
using SMIL or CSS animation — never html:live, even though it moves.

Reserve ```html:live for things the user actually clicks or drags
(sliders, buttons, a mini calculator, a small game). It runs live in a
sandboxed iframe with no access to this site's cookies or API, so make it
a complete standalone HTML document. Use plain ```html for anything else.
PROMPT;
