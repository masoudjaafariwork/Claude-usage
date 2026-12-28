// The website in Persian: English source text of site/index.html → its translation. scripts/site.mjs builds
// _site/fa/index.html from both (D124), so the two pages always have the same structure, images and downloads.
//
// - Change or add English text in site/index.html → change or add its line here. The build fails on an English
//   text without a translation, and on a line here whose English text is no longer in the page.
// - The key is the inner HTML (white space doesn't matter); short texts carry their tag or attribute with them.
// - <em> is for names in the app's own (English) interface: it is set left-to-right on the Persian page. Persian
//   emphasis is <b>. The app itself has no Persian interface, so menu names stay as they are on the screen.
/** @type {ReadonlyArray<readonly [english: string, persian: string]>} */
export const FA = [
  [
    'Claude Usage — your Claude and ChatGPT plan limits, always on top',
    'Claude Usage — سقف مصرف Claude و ChatGPT، همیشه جلوی چشم',
  ],
  [
    'Free, open-source desktop overlay for Windows, macOS and Linux that shows your Claude and ChatGPT plan usage limits: the 5-hour session, weekly and per-model limits with reset countdowns, a pace forecast and alerts. Each account signs in through your own Claude Code or Codex, in your browser — no login of its own, no telemetry.',
    'برنامهٔ رایگان و متن‌باز برای ویندوز، مک و لینوکس که سقف مصرف اشتراک Claude و ChatGPT را همیشه روی صفحه نشان می‌دهد: نشست ۵ساعته، سقف هفتگی و سقف هر مدل، با زمان باقی‌مانده تا بازنشانی، پیش‌بینی مصرف و هشدار. ورود هر حساب با Claude Code یا Codex خودتان و در مرورگر خودتان است؛ بدون سیستم ورود جداگانه و بدون ردیابی.',
  ],
  [
    'content="Claude Usage — your Claude and ChatGPT plan limits, always on top"',
    'content="Claude Usage — سقف مصرف Claude و ChatGPT، همیشه جلوی چشم"',
  ],
  [
    'A small always-on-top overlay with your Claude and ChatGPT limits — session, weekly and per-model, with reset countdowns, pace forecast and alerts. Windows, macOS, Linux. Free and open source.',
    'پنجره‌ای کوچک و همیشه‌رو با سقف مصرف Claude و ChatGPT شما: نشست فعلی، هفتگی و هر مدل، با زمان بازنشانی، پیش‌بینی مصرف و هشدار. برای ویندوز، مک و لینوکس. رایگان و متن‌باز.',
  ],
  [
    'The Claude Usage overlay: a Claude card and a ChatGPT pill next to the app\'s name and main features.',
    'برنامهٔ Claude Usage: یک کارت Claude و یک نوار ChatGPT کنار نام برنامه و قابلیت‌های اصلی‌اش.',
  ],
  [
    'Always-on-top desktop overlay that shows your Claude and ChatGPT plan usage limits: the 5-hour session, weekly and per-model limits with reset countdowns, pace forecast and alerts.',
    'برنامهٔ همیشه‌رو برای دسکتاپ که سقف مصرف اشتراک Claude و ChatGPT را نشان می‌دهد: نشست ۵ساعته، سقف هفتگی و سقف هر مدل، با زمان بازنشانی، پیش‌بینی مصرف و هشدار.',
  ],
  [
    '>Skip to content<',
    '>رفتن به محتوا<',
  ],
  [
    'aria-label="Sections"',
    'aria-label="بخش‌ها"',
  ],
  [
    '<a href="#features">Features</a>',
    '<a href="#features">قابلیت‌ها</a>',
  ],
  [
    '<a href="#privacy">Privacy</a>',
    '<a href="#privacy">حریم خصوصی</a>',
  ],
  [
    '<a href="#faq">FAQ</a>',
    '<a href="#faq">پرسش‌ها</a>',
  ],
  [
    'aria-label="Claude Usage on GitHub"',
    'aria-label="صفحهٔ Claude Usage در GitHub"',
  ],
  [
    'href="#download">Download</a>',
    'href="#download">دانلود</a>',
  ],
  [
    'Free &amp; open source · Windows · macOS · Linux',
    'رایگان و متن‌باز · ویندوز · مک · لینوکس',
  ],
  [
    'Your <span class="named"><svg class="mark mark-claude" viewBox="0 0 24 24" aria-hidden="true"><use href="#mark-claude"/></svg>Claude</span> and <span class="named"><svg class="mark mark-chatgpt" viewBox="0 0 24 24" aria-hidden="true"><use href="#mark-chatgpt"/></svg>ChatGPT</span> limits, <span class="accent">always in view.</span>',
    'سقف مصرف <span class="named"><svg class="mark mark-claude" viewBox="0 0 24 24" aria-hidden="true"><use href="#mark-claude"/></svg>Claude</span> و <span class="named"><svg class="mark mark-chatgpt" viewBox="0 0 24 24" aria-hidden="true"><use href="#mark-chatgpt"/></svg>ChatGPT</span>، <span class="accent">همیشه جلوی چشم.</span>',
  ],
  [
    'Claude Usage is a small always-on-top overlay that shows your current session, weekly and per-model limits — the same numbers as Claude’s <em>Settings → Usage</em> page and ChatGPT’s Codex usage page — and keeps them fresh while you work. Each account gets a window of its own.',
    'Claude Usage پنجره‌ای کوچک است که همیشه روی بقیهٔ پنجره‌ها می‌ماند و مصرف نشست فعلی، هفته و هر مدل را نشان می‌دهد؛ همان عددهای صفحهٔ <em>Settings → Usage</em> در Claude و صفحهٔ مصرف Codex در ChatGPT. تا وقتی کار می‌کنید خودش به‌روز می‌ماند و هر حساب پنجرهٔ خودش را دارد.',
  ],
  [
    'aria-label="Works with"',
    'aria-label="سازگار با"',
  ],
  [
    '<span class="js-download-label">Download</span>',
    '<span class="js-download-label">دانلود</span>',
  ],
  [
    'v{{version}} · Windows, macOS, Linux',
    'نسخهٔ {{version}} · ویندوز، مک، لینوکس',
  ],
  [
    'View on GitHub',
    'دیدن در GitHub',
  ],
  [
    '>All downloads<',
    '>همهٔ فایل‌های دانلود<',
  ],
  [
    'What’s new in v{{version}}',
    'تازه‌های نسخهٔ {{version}}',
  ],
  [
    'aria-label="In short"',
    'aria-label="خلاصه"',
  ],
  [
    '<li>Read-only</li>',
    '<li>فقط می‌خواند</li>',
  ],
  [
    '<li>No login of its own</li>',
    '<li>بدون سیستم ورود جداگانه</li>',
  ],
  [
    '<li>No telemetry</li>',
    '<li>بدون ردیابی</li>',
  ],
  [
    '<li>MIT licence</li>',
    '<li>مجوز MIT</li>',
  ],
  [
    'alt="The Claude Usage card: current session at 62 % with a reset countdown and a pace forecast, the weekly limits for all models and for one model, and this week’s usage split by app."',
    'alt="کارت Claude Usage: نشست فعلی روی ۶۲٪ با زمان مانده تا بازنشانی و پیش‌بینی مصرف، سقف هفتگی همهٔ مدل‌ها و یک مدل خاص، و سهم هر برنامه از مصرف این هفته."',
  ],
  [
    'alt="A ChatGPT account’s compact pill: the 5-hour limit, the week and one model’s weekly limit as small rings, each with the time until it resets, the OpenAI mark before the e-mail."',
    'alt="نوار فشردهٔ یک حساب ChatGPT: سقف ۵ساعته، هفته و سقف هفتگی یک مدل به شکل حلقه‌های کوچک، هر کدام با زمان مانده تا بازنشانی."',
  ],
  [
    'The overlay floats above an editor window: a Claude account’s card and a ChatGPT account’s compact pill.',
    'برنامه روی پنجرهٔ یک ویرایشگر دیده می‌شود: کارت یک حساب Claude و نوار فشردهٔ یک حساب ChatGPT.',
  ],
  [
    'alt="The expanded card with a session at 23 %, weekly limits at 52 % and 37 %, and this week’s split: Claude Code 74 %, Chats 16 %, Cowork 10 %."',
    'alt="کارت باز با نشست ۲۳٪، سقف‌های هفتگی ۵۲٪ و ۳۷٪، و سهم این هفته: Claude Code ۷۴٪، گفتگوها ۱۶٪، Cowork ۱۰٪."',
  ],
  [
    'At a glance',
    'در یک نگاه',
  ],
  [
    'The numbers you would otherwise keep checking',
    'عددهایی که مدام باید سراغشان می‌رفتید',
  ],
  [
    'Everything on Claude’s usage page — and ChatGPT’s — in cards that stay on top of your editor, browser or terminal and refresh themselves. The Claude or OpenAI mark in front of the e-mail says whose account it is.',
    'همهٔ اطلاعات صفحهٔ مصرف Claude و ChatGPT در کارت‌هایی که روی ویرایشگر، مرورگر یا ترمینال شما می‌مانند و خودشان به‌روز می‌شوند. نشان Claude یا OpenAI کنار ایمیل می‌گوید هر کارت برای کدام حساب است.',
  ],
  [
    '<b>Current session</b> The 5-hour limit as a ring, with a live countdown to its reset.',
    '<b>نشست فعلی</b> سقف ۵ساعته به شکل حلقه، با شمارش معکوس زنده تا بازنشانی.',
  ],
  [
    '<b>Weekly limits</b> All models, plus every model that has a weekly limit of its own.',
    '<b>سقف‌های هفتگی</b> همهٔ مدل‌ها با هم، و هر مدلی که سقف هفتگی جداگانه دارد.',
  ],
  [
    '<b>This week, by app</b> How your weekly usage splits between Claude Code, chats and Cowork.',
    '<b>این هفته، به تفکیک برنامه</b> سهم Claude Code، گفتگوها و Cowork از مصرف هفتگی شما.',
  ],
  [
    '<b>Pace forecast</b> “At this pace: limit in ~1h 15m” when your recent pace would hit 100 % before the reset.',
    '<b>پیش‌بینی مصرف</b> اگر با سرعت فعلی پیش از بازنشانی به ۱۰۰٪ برسید، زمانش را می‌گوید؛ مثلاً حدود ۱ ساعت و ۱۵ دقیقهٔ دیگر.',
  ],
  [
    '<b>Extra usage</b> Your extra-usage spending, when you have it switched on.',
    '<b>مصرف اضافه</b> هزینهٔ مصرف اضافهٔ شما، اگر روشنش کرده باشید.',
  ],
  [
    '<b>Plan and account</b> Your plan and the account the numbers belong to — hidden with one click while you share your screen.',
    '<b>اشتراک و حساب</b> نوع اشتراک و حسابی که عددها برای آن است. موقع اشتراک‌گذاری صفحه با یک کلیک پنهانش کنید.',
  ],
  [
    '<b>ChatGPT, too</b> Your ChatGPT plan’s 5-hour and weekly Codex limits, per-model limits and banked resets, in a card of its own.',
    '<b>ChatGPT هم هست</b> سقف‌های ۵ساعته و هفتگی Codex در اشتراک ChatGPT، سقف هر مدل و بازنشانی‌های ذخیره‌شده، در یک کارت جداگانه.',
  ],
  [
    'Before you hit the wall',
    'پیش از آن‌که به سقف بخورید',
  ],
  [
    'It tells you when to slow down',
    'خبرتان می‌کند که آهسته‌تر بروید',
  ],
  [
    'Colours change as a limit fills up, a notification arrives at 75 %, 90 % and 100 % — once per limit and usage window — and, if you like, another one when it resets. Point at the tray icon and every account’s limits show at once, with their reset times.',
    'هرچه به سقف نزدیک‌تر شوید رنگ‌ها عوض می‌شوند. در ۷۵٪، ۹۰٪ و ۱۰۰٪ هم یک اعلان می‌آید؛ برای هر سقف در هر دوره فقط یک بار، و اگر بخواهید یکی هم موقع بازنشانی. نشانگر ماوس را روی آیکن کنار ساعت ببرید تا وضعیت همهٔ حساب‌ها را با زمان بازنشانی‌شان یک‌جا ببینید.',
  ],
  [
    'alt="Card in green: session at 23 %."',
    'alt="کارت سبز: نشست روی ۲۳٪."',
  ],
  [
    'alt="Card in amber: session at 78 % and one weekly limit at 81 %."',
    'alt="کارت زرد: نشست روی ۷۸٪ و یک سقف هفتگی روی ۸۱٪."',
  ],
  [
    'alt="Card in red: session at 96 %, weekly limit at 91 %, and an extra-usage row."',
    'alt="کارت قرمز: نشست روی ۹۶٪، سقف هفتگی روی ۹۱٪ و یک ردیف مصرف اضافه."',
  ],
  [
    '<b>Plenty left</b> Under 75 %',
    '<b>هنوز جا دارید</b> کمتر از ۷۵٪',
  ],
  [
    '<b>Getting close</b> From 75 %',
    '<b>نزدیک سقف</b> از ۷۵٪',
  ],
  [
    '<b>Almost out</b> From 90 %',
    '<b>رو به پایان</b> از ۹۰٪',
  ],
  [
    'Several accounts, one frame',
    'چند حساب، یک قاب',
  ],
  [
    'Move them all in one go',
    'همه را با هم جابه‌جا کنید',
  ],
  [
    'Choose <em>Grouping</em> in the tray or on a card. In <em>Auto</em>, the default, two or more open accounts of one provider share a frame. Drag the header to move them together.',
    'از سینی سیستم یا منوی کارت، <em>Grouping</em> را انتخاب کنید. در حالت پیش‌فرض <em>Auto</em>، دو یا چند حساب باز از یک سرویس در یک قاب قرار می‌گیرند. با کشیدن سربرگ، همه را با هم جابه‌جا کنید.',
  ],
  [
    'Keep automatic groups by provider, mix Claude and ChatGPT in <a href="#custom-groups">custom groups</a> or choose <em>Free</em> to move each card independently.',
    'گروه‌بندی خودکار بر اساس سرویس را نگه دارید، Claude و ChatGPT را در <a href="#custom-groups">گروه‌های دلخواه</a> کنار هم بگذارید یا با <em>Free</em> هر کارت را جداگانه جابه‌جا کنید.',
  ],
  [
    'Drag cards between groups',
    'کارت‌ها را بین گروه‌ها جابه‌جا کنید',
  ],
  [
    'Set <em>Work</em> to <em>Grid</em>. Drag the Study card from <em>Personal</em> until its centre is over the right half of the ChatGPT card. Release it to start a new row in <em>Work</em>.',
    'چیدمان <em>Work</em> را روی <em>Grid</em> بگذارید. کارت مطالعه را از <em>Personal</em> بکشید تا مرکز آن روی نیمهٔ راست کارت ChatGPT قرار بگیرد. رهایش کنید تا ردیف تازه‌ای در <em>Work</em> شروع شود.',
  ],
  [
    'Work now has three cards, with Study below the Claude and ChatGPT cards.',
    'حالا گروه کاری سه کارت دارد و کارت مطالعه زیر کارت‌های Claude و ChatGPT است.',
  ],
  [
    '<b>Work</b> Study starts the second row.',
    '<b>کاری</b> کارت مطالعه در ابتدای ردیف دوم قرار گرفت.',
  ],
  [
    'Personal now has just the Home card.',
    'در گروه شخصی فقط کارت خانه مانده است.',
  ],
  [
    '<b>Personal</b> The frame shrinks to fit Home.',
    '<b>شخصی</b> قاب به اندازهٔ کارت خانه کوچک شد.',
  ],
  [
    '<b>Join</b> Drag the free card into the empty cell to complete the row. It inherits the group’s virtual desktops.',
    '<b>پیوستن</b> کارت آزاد را به خانهٔ خالی بکشید تا ردیف پر شود. کارت روی همان دسکتاپ‌های مجازی گروه نمایش داده می‌شود.',
  ],
  [
    '<b>Insert</b> Aim for the left or right half of a slot, or the upper or lower half in a stack. For hidden, collapsed or locked groups, use <em>Move to Group</em> instead.',
    '<b>درج</b> نیمهٔ چپ یا راست خانه و در چیدمان ستونی نیمهٔ بالا یا پایین آن را هدف بگیرید. برای گروه‌های مخفی، جمع‌شده یا قفل‌شده از <em>Move to Group</em> استفاده کنید.',
  ],
  [
    '<b>Detach</b> Drop a card on open desktop space. It stays there and keeps its desktop selection. Only <em>Custom</em> changes membership by dragging.',
    '<b>جدا کردن</b> کارت را در فضای خالی دسکتاپ رها کنید. همان‌جا می‌ماند و انتخاب دسکتاپ‌هایش حفظ می‌شود. فقط در حالت <em>Custom</em> می‌توانید با کشیدن کارت، گروهش را تغییر دهید.',
  ],
  [
    'Custom groups',
    'گروه‌های دلخواه',
  ],
  [
    'Work and personal, each in its own frame',
    'حساب‌های کاری و شخصی، هر کدام در قاب خودشان',
  ],
  [
    'Choose <em>Grouping</em> → <em>Custom</em> to organize cards by purpose. Pair Claude with ChatGPT for work, stack two Claude accounts for personal projects and leave a fifth card free.',
    'در منوی <em>Grouping</em> با انتخاب <em>Custom</em> کارت‌ها را بر اساس کاربردشان بچینید. برای کار، Claude و ChatGPT را کنار هم بگذارید، برای پروژه‌های شخصی دو حساب Claude را زیر هم بچینید و کارت پنجم را آزاد بگذارید.',
  ],
  [
    'alt="Work contains a Claude card and a ChatGPT card side by side."',
    'alt="یک کارت Claude و یک کارت ChatGPT کنار هم در قاب کاری."',
  ],
  [
    'alt="Personal contains two compact Claude cards stacked vertically."',
    'alt="دو کارت فشردهٔ Claude زیر هم در قاب شخصی."',
  ],
  [
    '<b>Work</b> Two providers, one project.',
    '<b>کاری</b> دو سرویس برای یک پروژه.',
  ],
  [
    '<b>Personal</b> Two compact Claude cards.',
    '<b>شخصی</b> دو کارت فشردهٔ Claude.',
  ],
  [
    '<b>Start with one card</b> In its <em>Grouping</em> menu, choose <em>Create New Group…</em> and enter a name. On another card, choose <em>Move to Group</em> to join it.',
    '<b>با یک کارت شروع کنید</b> از منوی <em>Grouping</em> آن، <em>Create New Group…</em> را انتخاب کنید و نامی بنویسید. کارت بعدی را با <em>Move to Group</em> به گروه اضافه کنید.',
  ],
  [
    '<h2>Name a group and add cards</h2>',
    '<h2>گروه را نام‌گذاری کنید و کارت‌ها را به آن بیفزایید</h2>',
  ],
  [
    '<b>Manage every group</b> Open <em>Custom Groups</em> in the tray, even with one window open. You can rename an empty group or change its layout before adding a card.',
    '<b>گروه‌ها را مدیریت کنید</b> حتی اگر فقط یک پنجره باز است، از منوی کنار ساعت <em>Custom Groups</em> را باز کنید. می‌توانید پیش از افزودن کارت، نام یا چیدمان گروه خالی را تغییر دهید.',
  ],
  [
    '<b>Keep your cards open</b> Choose <em>Remove from Group</em> for one card or <em>Ungroup</em> to delete the group. Cards keep their desktop selection. Closing a card saves its place in the group. Removing the account clears it.',
    '<b>کارت‌ها را باز نگه دارید</b> با <em>Remove from Group</em> یک کارت را جدا کنید یا با <em>Ungroup</em> گروه را حذف کنید. کارت‌ها روی همان دسکتاپ‌ها می‌مانند. با بستن کارت جای آن در گروه حفظ می‌شود و با حذف حساب، عضویتش پایان می‌یابد.',
  ],
  [
    'alt="The Rename Group editor with Work selected."',
    'alt="پنجرهٔ تغییر نام گروه با نام Work در حالت انتخاب."',
  ],
  [
    'Press <kbd>Enter</kbd> to save or <kbd>Esc</kbd> to cancel. Menus number groups with matching names.',
    'برای ذخیره <kbd>Enter</kbd> و برای انصراف <kbd>Esc</kbd> را بزنید. گروه‌های هم‌نام در منو شماره دارند.',
  ],
  [
    'Keep just the groups you need',
    'فقط گروه‌های موردنیازتان را نشان دهید',
  ],
  [
    'Open a frame’s menu or choose its name under <em>Custom Groups</em> in the tray. Each group remembers its settings when you restart.',
    'منوی قاب را باز کنید یا در منوی آیکون کنار ساعت، از بخش <em>Custom Groups</em> نام گروه را انتخاب کنید. تنظیمات هر گروه پس از اجرای دوبارهٔ برنامه حفظ می‌شود.',
  ],
  [
    'Work has a teal accent and two locked compact cards at 90% opacity.',
    'گروه کاری با سربرگ سبزآبی و دو کارت فشرده و قفل‌شده با کدری ۹۰ درصد.',
  ],
  [
    '<b>Work</b> Two compact cards, locked for click-through.',
    '<b>کاری</b> هر دو کارت فشرده و قفل‌اند و کلیک‌ها از آن‌ها عبور می‌کنند.',
  ],
  [
    'Personal folded into a violet header showing the group name and two accounts.',
    'گروه شخصی در یک سربرگ بنفش جمع شده و نام گروه و تعداد حساب‌ها پیداست.',
  ],
  [
    '<b>Personal</b> Just the header until you expand it.',
    '<b>شخصی</b> تا وقتی گروه را باز کنید، فقط سربرگ پیداست.',
  ],
  [
    '<b>Set the look</b> Pick an <em>Accent Color</em>. Set <em>Group Opacity</em> or inherit the global value. Hover over an unlocked group to bring the whole frame and its cards to full opacity.',
    '<b>ظاهر گروه را تغییر دهید</b> رنگ سربرگ را با <em>Accent Color</em> انتخاب کنید. در <em>Group Opacity</em> کدری گروه را جداگانه تنظیم کنید یا مقدار سراسری را نگه دارید. وقتی نشانگر روی گروهِ باز و بدون قفل است، قاب و کارت‌ها کاملاً مات می‌شوند.',
  ],
  [
    '<b>Save space</b> <em>Compact All</em> and <em>Expand All</em> change each open card’s view. <em>Collapse Group</em> keeps those sizes. <em>Hide Group</em> hides even the header. Usage keeps updating in both cases.',
    '<b>فضا آزاد کنید</b> با <em>Compact All</em> و <em>Expand All</em> اندازهٔ نمایش همهٔ کارت‌های باز را تغییر دهید. <em>Collapse Group</em> گروه را با حفظ اندازهٔ کارت‌ها جمع می‌کند. <em>Hide Group</em> سربرگ را هم پنهان می‌کند. در هر دو حالت مصرف همچنان به‌روز می‌شود.',
  ],
  [
    '<b>Get a group back</b> Showing all overlays preserves hidden and collapsed groups. Use <em>Show Group</em>, <em>Expand Group</em> or <em>Unlock Group</em> in the tray. The global lock takes priority.',
    '<b>گروه را برگردانید</b> با نمایش همهٔ پنجره‌ها، گروه‌های مخفی و جمع‌شده به همان حالت می‌مانند. از منوی کنار ساعت، <em>Show Group</em>، <em>Expand Group</em> یا <em>Unlock Group</em> را انتخاب کنید. قفل سراسری اولویت دارد.',
  ],
  [
    'Grid layout',
    'چیدمان شبکه‌ای',
  ],
  [
    'Five accounts in two columns',
    'پنج حساب در دو ستون',
  ],
  [
    'Choose <em>Grid</em> on a custom frame or under <em>Custom Groups</em> in the tray. Each group starts with two columns. Use <em>Grid Columns</em> to choose between 1 and 40.',
    'از منوی قاب گروه دلخواه یا از بخش <em>Custom Groups</em> در سینی سیستم، <em>Grid</em> را انتخاب کنید. هر گروه در ابتدا دو ستون دارد. با <em>Grid Columns</em> تعداد ستون‌ها را از ۱ تا ۴۰ تنظیم کنید.',
  ],
  [
    '<b>Use the space you need</b> With four columns selected and two cards open, only two columns take up space. The group remembers your choice when you switch layouts.',
    '<b>به اندازهٔ کارت‌های باز</b> اگر چهار ستون انتخاب کنید و فقط دو کارت باز باشد، تنها دو ستون جا می‌گیرند. با تغییر چیدمان، تعداد ستون‌های انتخابی هر گروه حفظ می‌شود.',
  ],
  [
    '<b>Drag a card to reorder</b> Cards fill each row from left to right. Drop a card into another cell and the others shift to make room. Drag the header to move them all.',
    '<b>با کشیدن کارت‌ها ترتیبشان را تغییر دهید</b> کارت‌ها در هر ردیف از چپ به راست چیده می‌شوند. کارتی را در خانهٔ دیگری رها کنید تا بقیه برایش جا باز کنند. با کشیدن سربرگ، همه را با هم جابه‌جا کنید.',
  ],
  [
    '<b>Mix card sizes</b> Each row fits its tallest card and each column fits its widest. On a small screen, try compact cards or change the column count.',
    '<b>کارت‌های کوچک و بزرگ را کنار هم بگذارید</b> بلندترین کارت هر ردیف ارتفاع آن را تعیین می‌کند و پهن‌ترین کارت هر ستون عرض آن را. روی نمایشگر کوچک، کارت‌ها را فشرده کنید یا تعداد ستون‌ها را تغییر دهید.',
  ],
  [
    'alt="Two expanded Claude and ChatGPT cards above three compact cards, with the last card alone on the left."',
    'alt="دو کارت بازشدهٔ Claude و ChatGPT بالای سه کارت فشرده قرار دارند. کارت آخر به‌تنهایی در سمت چپ ردیف سوم است."',
  ],
  [
    'alt="A frame headed “Claude · 2 accounts” with two expanded cards side by side: one account’s session at 23 %, the other’s at 78 %."',
    'alt="قابی با عنوان «Claude · 2 accounts» و دو کارت باز کنار هم: نشست یکی ۲۳٪ و دیگری ۷۸٪."',
  ],
  [
    'alt="A frame headed “Claude · 2 accounts” with two compact pills, one under the other."',
    'alt="قابی با عنوان «Claude · 2 accounts» و دو نوار فشرده زیر هم."',
  ],
  [
    '<b>Side by side</b> Full cards next to each other.',
    '<b>کنار هم</b> کارت‌های کامل، پهلوی هم.',
  ],
  [
    '<b>Stacked</b> Compact pills, one under another.',
    '<b>زیر هم</b> نوارهای فشرده، یکی زیر دیگری.',
  ],
  [
    '<b>Reorder by dragging</b> Drop a window at another place in its frame: it snaps in and the others make room.',
    '<b>ترتیب را با کشیدن عوض کنید</b> پنجره را در جای دیگری از قاب رها کنید؛ همان‌جا می‌نشیند و بقیه برایش جا باز می‌کنند.',
  ],
  [
    '<b>One frame per company</b> Claude and ChatGPT each have their own. A single window needs no frame and gets none.',
    '<b>برای هر شرکت یک قاب</b> Claude و ChatGPT هر کدام قاب خودشان را دارند. پنجرهٔ تنها قاب نمی‌خواهد و نمی‌گیرد.',
  ],
  [
    '<b>Or no frame at all</b> <em>Off</em> in the menu, or <em>Ungroup</em> on the frame, lets you place every window freely.',
    '<b>یا اصلاً بدون قاب</b> با <em>Off</em> در منو یا <em>Ungroup</em> روی قاب، هر پنجره را هر جا خواستید بگذارید.',
  ],
  [
    '<p class="kicker">Features</p>',
    '<p class="kicker">قابلیت‌ها</p>',
  ],
  [
    'Made to stay out of your way',
    'ساخته شده تا مزاحم کارتان نباشد',
  ],
  [
    'A card when you want detail, a pill when you want space, and nothing in between you and your work.',
    'کارت برای وقتی که جزئیات می‌خواهید، نوار فشرده برای وقتی که جا می‌خواهید.',
  ],
  [
    'Always on top, anywhere',
    'همیشه رو، هر جا که بخواهید',
  ],
  [
    'Drag it to any monitor and right up to the screen edge. It remembers where you left it; <em>Move to display</em> sends it to another screen, <em>Show on desktops…</em> keeps it on the virtual desktops you tick.',
    'آن را روی هر نمایشگری و تا لبهٔ صفحه بکشید؛ جایش یادش می‌ماند. <em>Move to display</em> آن را به نمایشگر دیگر می‌فرستد و <em>Show on desktops…</em> آن را فقط روی دسکتاپ‌های مجازی‌ای که تیک زده‌اید نگه می‌دارد.',
  ],
  [
    '<h3>Groups</h3>',
    '<h3>گروه‌بندی</h3>',
  ],
  [
    '<h3>Compact pill</h3>',
    '<h3>نوار فشرده</h3>',
  ],
  [
    'The session and your weekly limits as small rings in a slim bar, each with the time until it resets. Choose which limits it shows.',
    'نشست و سقف‌های هفتگی به شکل حلقه‌های کوچک در یک نوار باریک، هر کدام با زمان مانده تا بازنشانی. خودتان انتخاب می‌کنید کدام‌ها دیده شوند.',
  ],
  [
    'Click-through lock',
    'قفل با عبور کلیک',
  ],
  [
    'Lock it and every click goes straight to the window underneath. Unlock from the tray or with a shortcut.',
    'قفلش کنید تا کلیک‌ها مستقیم به پنجرهٔ زیرش برسند. از آیکن کنار ساعت یا با کلید میانبر بازش کنید.',
  ],
  [
    'Your look',
    'ظاهر به سلیقهٔ شما',
  ],
  [
    'Size 90–150 %, dark, light or like your system, and 50–100 % opacity — a see-through overlay turns solid while the mouse is over it.',
    'اندازهٔ ۹۰ تا ۱۵۰٪، تیره، روشن یا هماهنگ با سیستم، و شفافیت ۵۰ تا ۱۰۰٪. وقتی نیمه‌شفاف است، با رفتن ماوس رویش کاملاً پررنگ می‌شود.',
  ],
  [
    'Keyboard shortcuts',
    'کلیدهای میانبر',
  ],
  [
    'Show or hide it with <span class="combo"><kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>U</kbd></span> and lock it with <span class="combo"><kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>U</kbd></span> — from any app (<span class="combo"><kbd>⌘</kbd><kbd>⌥</kbd><kbd>U</kbd></span> on a Mac).',
    'با <span class="combo"><kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>U</kbd></span> نشانش دهید یا پنهانش کنید و با <span class="combo"><kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>U</kbd></span> قفلش کنید؛ از داخل هر برنامه‌ای (روی مک <span class="combo"><kbd>⌘</kbd><kbd>⌥</kbd><kbd>U</kbd></span>).',
  ],
  [
    'Every account at a glance',
    'همهٔ حساب‌ها در یک نگاه',
  ],
  [
    'One tray or menu-bar icon. Point at it and a small card lists every account with each limit’s percentage, the time left and the clock time of its reset — move onto it to scroll a long list; a click shows or hides the overlays.',
    'فقط یک آیکن کنار ساعت یا در نوار منو. ماوس را رویش ببرید تا کارتی کوچک همهٔ حساب‌ها را با درصد هر سقف، زمان مانده و ساعت بازنشانی نشان دهد. اگر فهرست بلند است، ماوس را روی کارت ببرید و پیمایش کنید. با کلیک هم پنجره‌ها پنهان یا نمایان می‌شوند.',
  ],
  [
    '<h3>Several accounts</h3>',
    '<h3>چند حساب</h3>',
  ],
  [
    'Several Claude accounts? Give each one a window of its own and see them all at once, or switch in one window.',
    'چند حساب Claude دارید؟ برای هر کدام یک پنجره باز کنید و همه را با هم ببینید، یا در یک پنجره بینشان جابه‌جا شوید.',
  ],
  [
    'ChatGPT limits too',
    'سقف‌های ChatGPT هم هست',
  ],
  [
    'Your ChatGPT plan’s 5-hour and weekly Codex limits, per-model limits and banked resets — in a card of its own, read through your own Codex.',
    'سقف‌های ۵ساعته و هفتگی Codex در اشتراک ChatGPT، سقف هر مدل و بازنشانی‌های ذخیره‌شده، در کارت خودش و از راه Codex خودتان.',
  ],
  [
    'One-button sign-in, kept fresh',
    'ورود با یک دکمه، همیشه تازه',
  ],
  [
    '<em>Sign in to Claude</em> or <em>Sign in to ChatGPT</em> lets your own Claude Code or Codex sign in through your browser, into a folder of its own for that account (Claude Code missing? Anthropic’s installer runs first). An expired Claude Code sign-in is renewed in the background.',
    'با <em>Sign in to Claude</em> یا <em>Sign in to ChatGPT</em>، برنامهٔ Claude Code یا Codex خودتان از راه مرورگر وارد حساب می‌شود و ورود هر حساب در پوشهٔ خودش می‌ماند. Claude Code ندارید؟ اول نصب‌کنندهٔ خود Anthropic اجرا می‌شود. ورود منقضی‌شدهٔ Claude Code هم در پس‌زمینه تمدید می‌شود.',
  ],
  [
    'Fine when offline',
    'آفلاین هم کار راه‌انداز',
  ],
  [
    'Offline, rate-limited or signed out: it keeps showing the last numbers, clearly marked as old, and catches up by itself.',
    'اینترنت قطع است، درخواست‌ها محدود شده یا از حساب خارج شده‌اید؟ آخرین عددها با نشانهٔ واضحِ «قدیمی» می‌مانند و بعد خودشان به‌روز می‌شوند.',
  ],
  [
    'Claude desktop app as backup',
    'برنامهٔ دسکتاپ Claude، پشتیبان',
  ],
  [
    'Claude Code’s sign-in expired? It can show the usage the Claude desktop app records by itself for the same organization — no extra sign-in.',
    'ورود Claude Code منقضی شده؟ برنامه می‌تواند مصرفی را که برنامهٔ دسکتاپ Claude برای همان سازمان ثبت می‌کند نشان دهد؛ بدون ورود دوباره.',
  ],
  [
    'Updates itself',
    'خودش به‌روز می‌شود',
  ],
  [
    'New versions download in the background and install when you quit — or right away with <em>Restart to update</em>.',
    'نسخه‌های تازه در پس‌زمینه دانلود و موقع بستن برنامه نصب می‌شوند، یا همان لحظه با <em>Restart to update</em>.',
  ],
  [
    'In every state',
    'در هر وضعیتی',
  ],
  [
    'Clear about what it knows — and what it doesn’t',
    'روشن می‌گوید چه می‌داند و چه نمی‌داند',
  ],
  [
    'Expired sign-ins, a missing Claude Code, old data: the card always says what’s going on and offers the next step.',
    'ورود منقضی‌شده، نبودن Claude Code یا دادهٔ قدیمی: کارت همیشه می‌گوید چه خبر است و قدم بعدی چیست.',
  ],
  [
    'alt="The compact pill with three rings: session 23 % resetting in 2 hours 17 minutes, week 52 % and one model 37 % resetting in 4 days 17 hours."',
    'alt="نوار فشرده با سه حلقه: نشست ۲۳٪ که تا ۲ ساعت و ۱۷ دقیقهٔ دیگر بازنشانی می‌شود، هفته ۵۲٪ و یک مدل ۳۷٪ با ۴ روز و ۱۷ ساعت مانده."',
  ],
  [
    '<b>Compact pill</b> The session and weekly limits with their reset countdowns, refresh and expand — nothing more.',
    '<b>نوار فشرده</b> نشست و سقف‌های هفتگی با زمان بازنشانی، دکمهٔ تازه‌سازی و باز کردن؛ همین و بس.',
  ],
  [
    'alt="The card in the light theme."',
    'alt="کارت با پوستهٔ روشن."',
  ],
  [
    '<b>Light theme</b> Or dark, or whatever your system uses.',
    '<b>پوستهٔ روشن</b> یا تیره، یا هر چه سیستم شما دارد.',
  ],
  [
    'alt="First account’s pill with its e-mail under the rings."',
    'alt="نوار حساب اول با ایمیلش زیر حلقه‌ها."',
  ],
  [
    'alt="Second account’s pill with another e-mail."',
    'alt="نوار حساب دوم با ایمیلی دیگر."',
  ],
  [
    '<b>A window per account</b> Each with its own numbers, e-mail and warnings; close any one on its own. Shown with grouping off.',
    '<b>یک پنجره برای هر حساب</b> هر کدام با عددها، ایمیل و هشدار خودش؛ هر کدام را جدا ببندید. این‌جا گروه‌بندی خاموش است.',
  ],
  [
    'alt="The ChatGPT card: 5-hour limit at 41 % with a pace forecast, the weekly limit at 58 %, a per-model limit and one banked reset."',
    'alt="کارت ChatGPT: سقف ۵ساعته روی ۴۱٪ با پیش‌بینی مصرف، سقف هفتگی روی ۵۸٪، سقف یک مدل و یک بازنشانی ذخیره‌شده."',
  ],
  [
    '<b>ChatGPT, too</b> Your ChatGPT plan’s Codex limits, read by your own Codex — with per-model limits and banked resets.',
    '<b>ChatGPT هم هست</b> سقف‌های Codex در اشتراک ChatGPT که Codex خودتان می‌خواند، همراه سقف هر مدل و بازنشانی‌های ذخیره‌شده.',
  ],
  [
    'alt="Claude’s pill: session 23 %, week 52 %, one model 37 %."',
    'alt="نوار Claude: نشست ۲۳٪، هفته ۵۲٪، یک مدل ۳۷٪."',
  ],
  [
    'alt="ChatGPT’s pill: 5 hours 18 %, week 46 %."',
    'alt="نوار ChatGPT: ۵ساعته ۱۸٪، هفته ۴۶٪."',
  ],
  [
    '<b>Side by side</b> Claude and ChatGPT in windows of their own, each with its own alerts.',
    '<b>در کنار هم</b> Claude و ChatGPT هر کدام در پنجرهٔ خودشان، با هشدارهای خودشان.',
  ],
  [
    'alt="Card with the banner “Renewing sign-in… Your Claude sign-in has expired. Claude Code is renewing it in the background — nothing to do.”"',
    'alt="کارتی با پیام «Renewing sign-in…»: ورود Claude منقضی شده و Claude Code دارد آن را در پس‌زمینه تمدید می‌کند."',
  ],
  [
    '<b>Renewing the sign-in</b> Your Claude Code renews its own sign-in in the background; fresh numbers follow.',
    '<b>تمدید ورود</b> Claude Code خودتان ورودش را در پس‌زمینه تمدید می‌کند و بعد عددهای تازه می‌رسند.',
  ],
  [
    'alt="Card saying “Sign in to see your limits” with a Sign in to Claude button and a Sign in to ChatGPT button."',
    'alt="کارتی با پیام «Sign in to see your limits» و دو دکمه برای ورود به Claude و ChatGPT."',
  ],
  [
    '<b>First run</b> Sign in to Claude or ChatGPT through your browser — each account into a folder of its own, apart from your editor’s sign-in. No Claude Code yet? The same button installs it with Anthropic’s own installer first.',
    '<b>اجرای اول</b> از راه مرورگر وارد Claude یا ChatGPT شوید. ورود هر حساب در پوشهٔ خودش می‌ماند و از ورود ویرایشگر شما جداست. Claude Code ندارید؟ همان دکمه اول آن را با نصب‌کنندهٔ خود Anthropic نصب می‌کند.',
  ],
  [
    'alt="Card with greyed-out numbers and the banner “Sign in again” with a Sign in button."',
    'alt="کارتی با عددهای خاکستری و پیام «Sign in again» با یک دکمهٔ ورود."',
  ],
  [
    '<b>Last known numbers</b> Greyed out and labelled with their age until fresh ones arrive. A sign-in that couldn’t be renewed? One button signs you in again.',
    '<b>آخرین عددهای موجود</b> تا رسیدن عددهای تازه، خاکستری و همراه با زمانشان نشان داده می‌شوند. ورود تمدید نشد؟ با یک دکمه دوباره وارد شوید.',
  ],
  [
    'alt="Card with the footer “via Claude Desktop · as of 00:13” and reset time unknown."',
    'alt="کارتی با پانویس «via Claude Desktop · as of 00:13» و زمان بازنشانی نامعلوم."',
  ],
  [
    '<b>Via the Claude desktop app</b> Its own usage history as a backup: says where the numbers came from and how old they are.',
    '<b>از برنامهٔ دسکتاپ Claude</b> تاریخچهٔ مصرف خودش به‌عنوان پشتیبان؛ کارت می‌گوید عددها از کجا آمده‌اند و چقدر قدیمی‌اند.',
  ],
  [
    'alt="The compact pill with a lock icon in place of its buttons."',
    'alt="نوار فشرده با آیکن قفل به جای دکمه‌ها."',
  ],
  [
    '<b>Locked</b> A lock icon replaces the buttons; clicks go through to the window below.',
    '<b>قفل‌شده</b> آیکن قفل جای دکمه‌ها را می‌گیرد و کلیک‌ها به پنجرهٔ زیرین می‌رسند.',
  ],
  [
    'Privacy &amp; security',
    'حریم خصوصی و امنیت',
  ],
  [
    'Private by design',
    'از پایه خصوصی',
  ],
  [
    '<b>Read-only.</b> Each account is signed in by your own Claude Code into a folder of its own; the app reads that sign-in and never changes or refreshes it — refreshing would sign Claude Code out. Claude Code’s own <code>~/.claude</code>, the sign-in of your terminals and editor, is never touched.',
    '<b>فقط می‌خواند.</b> هر حساب را Claude Code خودتان در پوشهٔ جداگانه‌ای وارد می‌کند. برنامه آن ورود را فقط می‌خواند و هرگز تغییر یا تمدیدش نمی‌کند، چون تمدید آن Claude Code را از حساب خارج می‌کرد. به <code>~/.claude</code>، یعنی ورود ترمینال و ویرایشگر شما، اصلاً دست نمی‌زند.',
  ],
  [
    '<b>One destination.</b> That token goes only to <code>api.anthropic.com</code>, in the same usage request Claude Code’s own <code>/usage</code> makes. The only other request is the update check on github.com.',
    '<b>فقط یک مقصد.</b> این توکن فقط به <code>api.anthropic.com</code> فرستاده می‌شود، در همان درخواستی که دستور <code>/usage</code> خود Claude Code می‌فرستد. تنها درخواست دیگر، بررسی نسخهٔ تازه در github.com است.',
  ],
  [
    '<b>ChatGPT through your own Codex.</b> For a ChatGPT card the app starts your Codex hidden for a moment and asks it for your limits; Codex asks OpenAI with its own sign-in. The app never reads that sign-in, never sees a ChatGPT token and sends no prompt.',
    '<b>ChatGPT از راه Codex خودتان.</b> برای کارت ChatGPT، برنامه Codex شما را لحظه‌ای پنهان اجرا می‌کند و سقف‌ها را از آن می‌پرسد. Codex هم با ورود خودش از OpenAI می‌پرسد. برنامه آن ورود را نمی‌خواند، هیچ توکن ChatGPT نمی‌بیند و هیچ پرامپتی نمی‌فرستد.',
  ],
  [
    '<b>No login of its own.</b> No claude.ai or ChatGPT password, cookies or session tokens — Anthropic doesn’t allow third-party apps to ask for them. Signing in is always your own Claude Code or Codex, in your own browser.',
    '<b>بدون سیستم ورود جداگانه.</b> نه رمز claude.ai یا ChatGPT می‌خواهد، نه کوکی و نه توکن نشست؛ Anthropic اجازهٔ گرفتن این‌ها را به برنامه‌های دیگر نمی‌دهد. ورود همیشه با Claude Code یا Codex خودتان و در مرورگر خودتان است.',
  ],
  [
    '<b>No telemetry.</b> No analytics, no accounts, no servers of ours. The diagnostic log removes tokens and e-mail addresses before anything is written.',
    '<b>بدون ردیابی.</b> نه آمارگیری، نه حساب کاربری، نه سروری از ما. توکن‌ها و ایمیل‌ها پیش از نوشته شدن گزارش عیب‌یابی از آن حذف می‌شوند.',
  ],
  [
    '<b>Open source.</b> MIT-licensed; the code and the build workflow that makes the installers are on GitHub.',
    '<b>متن‌باز.</b> با مجوز MIT؛ کد برنامه و روند ساخت فایل‌های نصب در GitHub است.',
  ],
  [
    'Everything the app reads and every request it makes',
    'هر چه برنامه می‌خواند و هر درخواستی که می‌فرستد',
  ],
  [
    '>Your computer<',
    '>کامپیوتر شما<',
  ],
  [
    'each account’s sign-in: its own folder or the macOS Keychain',
    'ورود هر حساب: پوشهٔ خودش یا Keychain مک',
  ],
  [
    '<b>Claude desktop app</b> <span>',
    '<b>برنامهٔ دسکتاپ Claude</b> <span>',
  ],
  [
    'its usage history file (backup)',
    'فایل تاریخچهٔ مصرفش (پشتیبان)',
  ],
  [
    '<b>Your Codex</b>',
    '<b>Codex شما</b>',
  ],
  [
    'for ChatGPT: run hidden; its session logs (backup)',
    'برای ChatGPT: اجرای پنهان؛ گزارش نشست‌هایش (پشتیبان)',
  ],
  [
    '<span>read-only</span>',
    '<span>فقط خواندن</span>',
  ],
  [
    'usage · every 3 min',
    'مصرف · هر ۳ دقیقه',
  ],
  [
    '>the usage numbers<',
    '>عددهای مصرف<',
  ],
  [
    'asked by your Codex',
    'Codex شما می‌پرسد',
  ],
  [
    '>your ChatGPT limits<',
    '>سقف‌های ChatGPT شما<',
  ],
  [
    'updates · every 6 h',
    'به‌روزرسانی · هر ۶ ساعت',
  ],
  [
    '>is there a new version?<',
    '>نسخهٔ تازه‌ای هست؟<',
  ],
  [
    'Nothing else. No analytics, no crash reports, no third parties.',
    'همین و بس. نه آمارگیری، نه گزارش خطا، نه شخص ثالث.',
  ],
  [
    '<p class="kicker">Getting started</p>',
    '<p class="kicker">شروع کار</p>',
  ],
  [
    'Up and running in a minute',
    'در یک دقیقه آماده است',
  ],
  [
    'Download and open it',
    'دانلود کنید و بازش کنید',
  ],
  [
    'Pick the file for your system <a href="#download">below</a>. The builds aren’t code-signed yet, so the first start shows a warning — the steps are next to each download.',
    'فایل مناسب سیستم خود را از <a href="#download">پایین صفحه</a> بردارید. فایل‌ها هنوز امضای دیجیتال ندارند، پس بار اول هشداری می‌بینید؛ راه رد شدن از آن کنار هر دانلود نوشته شده است.',
  ],
  [
    'Sign in through your browser',
    'از راه مرورگر وارد شوید',
  ],
  [
    'Click <em>Sign in to Claude</em> or <em>Sign in to ChatGPT</em> on the card and finish in your browser. Each account gets a sign-in of its own — the one your editor uses stays as it is. No Claude Code yet? The same button installs it first.',
    'روی کارت، <em>Sign in to Claude</em> یا <em>Sign in to ChatGPT</em> را بزنید و کار را در مرورگر تمام کنید. هر حساب ورود جداگانه‌ای می‌گیرد و ورود ویرایشگر شما دست نمی‌خورد. Claude Code ندارید؟ همان دکمه اول نصبش می‌کند.',
  ],
  [
    'Put it where you want it',
    'هر جا خواستید بگذاریدش',
  ],
  [
    'Drag the card anywhere, switch to the compact pill, lock it so clicks pass through. Right-click or <em>⋯</em> opens the menu.',
    'کارت را هر جا بکشید، به نوار فشرده تبدیلش کنید یا قفلش کنید تا کلیک‌ها از آن رد شوند. منو با کلیک راست یا <em>⋯</em> باز می‌شود.',
  ],
  [
    'What you need',
    'چه چیزی لازم دارید',
  ],
  [
    'A <b>Claude Pro, Max, Team or Enterprise</b> plan — the plans with Claude Code.',
    'اشتراک <b>Claude Pro، Max، Team یا Enterprise</b>؛ یعنی اشتراک‌هایی که Claude Code دارند.',
  ],
  [
    '<b>Claude Code</b>: the <code>claude</code> command, or the Claude Code extension for VS Code, Cursor, Windsurf or VSCodium. Not installed? The overlay installs it for you.',
    '<b>Claude Code</b>: دستور <code>claude</code> یا افزونهٔ Claude Code برای VS Code، Cursor، Windsurf یا VSCodium. نصب نیست؟ برنامه برایتان نصبش می‌کند.',
  ],
  [
    'Optional: the <b>Claude desktop app</b> (Windows, macOS), running — it fills gaps for a signed-in account of the same organization: rougher numbers, up to ~20 minutes old, without reset times.',
    'اختیاری: <b>برنامهٔ دسکتاپ Claude</b> (ویندوز و مک) در حال اجرا. جای خالی داده‌های حساب واردشده از همان سازمان را پر می‌کند، با عددهایی تقریبی‌تر، تا حدود ۲۰ دقیقه قدیمی و بدون زمان بازنشانی.',
  ],
  [
    'For your <b>ChatGPT limits</b>: a ChatGPT plan and <b>Codex</b> — the Codex app, the <code>codex</code> command or the Codex extension for VS Code. <em>Sign in to ChatGPT</em> opens ChatGPT’s sign-in in your browser.',
    'برای <b>سقف‌های ChatGPT</b>: اشتراک ChatGPT و <b>Codex</b>؛ برنامهٔ Codex، دستور <code>codex</code> یا افزونه‌اش برای VS Code. دکمهٔ <em>Sign in to ChatGPT</em> صفحهٔ ورود ChatGPT را در مرورگر باز می‌کند.',
  ],
  [
    '<h3>Shortcuts</h3>',
    '<h3>کلیدهای میانبر</h3>',
  ],
  [
    '<th scope="col">Action</th><th scope="col">Windows / Linux</th><th scope="col">macOS</th>',
    '<th scope="col">کار</th><th scope="col">ویندوز / لینوکس</th><th scope="col">مک</th>',
  ],
  [
    '>Show / hide<',
    '>نمایش / پنهان<',
  ],
  [
    '>Lock / unlock<',
    '>قفل / باز<',
  ],
  [
    '>Size</th>',
    '>اندازه</th>',
  ],
  [
    'The first two work from any app; switch them off or change them in the menu and settings. Size works while the overlay has focus, also with <kbd>Ctrl</kbd> + mouse wheel.',
    'دو مورد اول از داخل هر برنامه‌ای کار می‌کنند؛ در منو و تنظیمات می‌توانید خاموششان کنید یا تغییرشان دهید. تغییر اندازه وقتی کار می‌کند که پنجرهٔ برنامه فعال باشد؛ با <kbd>Ctrl</kbd> و چرخ ماوس هم می‌شود.',
  ],
  [
    '<p class="kicker">Download</p>',
    '<p class="kicker">دانلود</p>',
  ],
  [
    'Get Claude Usage',
    'Claude Usage را بگیرید',
  ],
  [
    'Version <b>{{version}}</b> · released {{releaseDate}} · <a href="{{releaseUrl}}">release notes</a>',
    'نسخهٔ <b>{{version}}</b> · انتشار {{releaseDateFa}} · <a href="{{releaseUrl}}">یادداشت‌های نسخه (انگلیسی)</a>',
  ],
  [
    '<h3>Windows</h3>',
    '<h3>ویندوز</h3>',
  ],
  [
    '10 and 11 · x64',
    '۱۰ و ۱۱ · x64',
  ],
  [
    '>Your system<',
    '>سیستم شما<',
  ],
  [
    'data-kind="Installer"',
    'data-kind="نصب‌کننده"',
  ],
  [
    'Installer <span class="tag">recommended</span>',
    'نصب‌کننده <span class="tag">پیشنهاد ما</span>',
  ],
  [
    'data-kind="Portable"',
    'data-kind="بدون نصب"',
  ],
  [
    '<span class="dl-title">Portable</span>',
    '<span class="dl-title">بدون نصب (Portable)</span>',
  ],
  [
    'The installer needs no admin rights, adds a Start-menu shortcut and <b>updates itself</b>. The portable exe runs from anywhere and tells you about new versions.',
    'نصب‌کننده دسترسی مدیر نمی‌خواهد، میانبر منوی Start می‌سازد و <b>خودش به‌روز می‌شود</b>. نسخهٔ بدون نصب از هر جا اجرا می‌شود و نسخه‌های تازه را خبر می‌دهد.',
  ],
  [
    'If SmartScreen says <em>“Windows protected your PC”</em>: <b>More info → Run anyway</b>.',
    'اگر SmartScreen پیام <em>“Windows protected your PC”</em> داد: <em>More info → Run anyway</em>.',
  ],
  [
    '<h3>macOS</h3>',
    '<h3>مک</h3>',
  ],
  [
    'Apple Silicon and Intel',
    'Apple Silicon و Intel',
  ],
  [
    'M1 and later',
    'M1 به بعد',
  ],
  [
    'Open the dmg and drag the app to <em>Applications</em>. It lives in the menu bar.',
    'فایل dmg را باز کنید و برنامه را به <em>Applications</em> بکشید. برنامه در نوار منو می‌ماند.',
  ],
  [
    'The app isn’t notarized by Apple yet. On first launch open <b>System Settings → Privacy &amp; Security → Open Anyway</b>, or run once:',
    'اپل هنوز برنامه را تأیید (notarize) نکرده است. در اولین اجرا به <em>System Settings → Privacy &amp; Security → Open Anyway</em> بروید، یا یک بار این را اجرا کنید:',
  ],
  [
    'When macOS asks for Keychain access, choose <b>Always Allow</b>. New versions: you get a notice and the download page.',
    'وقتی مک اجازهٔ دسترسی به Keychain خواست، <em>Always Allow</em> را بزنید. برای نسخه‌های تازه خبرتان می‌کند و صفحهٔ دانلود را باز می‌کند.',
  ],
  [
    '<h3>Linux</h3>',
    '<h3>لینوکس</h3>',
  ],
  [
    'any distribution',
    'همهٔ توزیع‌ها',
  ],
  [
    'Debian, Ubuntu',
    'دبیان، اوبونتو',
  ],
  [
    'AppImage — make it executable and run it; it <b>updates itself</b>. It needs FUSE 2 (<code>libfuse2t64</code> on Ubuntu 24.04+, <code>libfuse2</code> before). A sandbox error? Start it with <code>--no-sandbox</code>.',
    'AppImage: قابل اجرایش کنید و بازش کنید؛ <b>خودش به‌روز می‌شود</b>. به FUSE 2 نیاز دارد (<code>libfuse2t64</code> در اوبونتو ۲۴٫۰۴ به بعد، <code>libfuse2</code> در قدیمی‌ترها). خطای sandbox داد؟ با <code>--no-sandbox</code> اجرایش کنید.',
  ],
  [
    'deb — install it with apt:',
    'deb: با apt نصبش کنید:',
  ],
  [
    'On GNOME the tray icon needs the AppIndicator extension.',
    'در GNOME برای دیدن آیکن برنامه افزونهٔ AppIndicator لازم است.',
  ],
  [
    '<b>Tested on Windows 11.</b> The macOS and Linux builds come from the same release workflow but haven’t been tried on a real Mac or Linux machine yet — if something doesn’t work there, please <a href="{{repoUrl}}/issues">open an issue</a>. Prefer to build it yourself? <a href="{{repoUrl}}#run-from-source">Run it from source</a>.',
    '<b>روی ویندوز ۱۱ آزمایش شده است.</b> نسخه‌های مک و لینوکس با همان روند ساخته می‌شوند ولی هنوز روی مک یا لینوکس واقعی امتحان نشده‌اند. اگر چیزی آن‌جا کار نکرد، لطفاً <a href="{{repoUrl}}/issues">گزارش دهید</a>. می‌خواهید خودتان بسازیدش؟ <a href="{{repoUrl}}#run-from-source">از روی کد اجرایش کنید</a>.',
  ],
  [
    '<p class="kicker">FAQ</p>',
    '<p class="kicker">پرسش‌های رایج</p>',
  ],
  [
    'Questions, answered',
    'پرسش‌ها و پاسخ‌ها',
  ],
  [
    'Is this an official Anthropic app?',
    'این برنامهٔ رسمی Anthropic است؟',
  ],
  [
    'No. Claude Usage is an independent open-source project, not affiliated with or endorsed by Anthropic or OpenAI. It shows the same usage numbers Claude’s and ChatGPT’s own apps show; the endpoints behind them aren’t public APIs and can change without notice. Claude is a trademark of Anthropic, ChatGPT and OpenAI are trademarks of OpenAI; their marks only show which service an account belongs to.',
    'نه. Claude Usage پروژه‌ای مستقل و متن‌باز است و وابسته به Anthropic یا OpenAI یا مورد تأیید آن‌ها نیست. همان عددهایی را نشان می‌دهد که برنامه‌های خود Claude و ChatGPT نشان می‌دهند؛ ولی منبع این عددها API عمومی نیست و ممکن است بی‌خبر تغییر کند. Claude نشان تجاری Anthropic است و ChatGPT و OpenAI نشان‌های تجاری OpenAI هستند؛ لوگوهایشان فقط نشان می‌دهند هر حساب برای کدام سرویس است.',
  ],
  [
    'Can it show my ChatGPT limits too?',
    'سقف‌های ChatGPT را هم نشان می‌دهد؟',
  ],
  [
    'Yes — <em>Sign in to ChatGPT</em> on a new window (or menu → <em>ChatGPT account</em> → <em>Add account (sign in)…</em>) gives them a card of their own. It shows your ChatGPT plan’s Codex limits: the 5-hour and weekly windows (shared by Codex, ChatGPT Work, ChatGPT for Excel and Workspace Agents), per-model limits, credits and banked resets — the same numbers as <code>chatgpt.com/codex/settings/usage</code>. Regular ChatGPT chats aren’t part of these limits, so they aren’t shown.',
    'بله. با <em>Sign in to ChatGPT</em> در یک پنجرهٔ تازه (یا در منو: <em>ChatGPT account → Add account (sign in)…</em>) کارت جداگانه‌ای می‌گیرند. این کارت سقف‌های Codex در اشتراک ChatGPT شما را نشان می‌دهد: دوره‌های ۵ساعته و هفتگی (مشترک میان Codex، ChatGPT Work، ChatGPT for Excel و Workspace Agents)، سقف هر مدل، اعتبار و بازنشانی‌های ذخیره‌شده؛ همان عددهای <code>chatgpt.com/codex/settings/usage</code>. گفتگوهای معمولی ChatGPT جزو این سقف‌ها نیستند، پس نشان داده نمی‌شوند.',
  ],
  [
    'The app reads them through your own Codex (the Codex app, the <code>codex</code> command or the VS Code extension): it starts Codex hidden for a moment, and Codex asks OpenAI with its own sign-in. Signing in opens ChatGPT’s sign-in page in your browser (when Windows has reserved the port Codex needs for that, the app offers to free it with one click and Windows’ administrator prompt, or to sign in with a one-time code instead), and Codex keeps the sign-in in a folder the app makes for that account — never in Codex’s own <code>~/.codex</code>, which your Codex app and editor use. Several ChatGPT accounts work like several Claude accounts.',
    'برنامه آن‌ها را از راه Codex خودتان می‌خواند (برنامهٔ Codex، دستور <code>codex</code> یا افزونهٔ VS Code): Codex را لحظه‌ای پنهان اجرا می‌کند و Codex با ورود خودش از OpenAI می‌پرسد. برای ورود، صفحهٔ ورود ChatGPT در مرورگر باز می‌شود. اگر ویندوز پورت لازم برای Codex را رزرو کرده باشد، برنامه پیشنهاد می‌دهد آن را با یک کلیک و تأیید مدیر ویندوز آزاد کند، یا به جایش با کد یک‌بارمصرف وارد شوید. Codex ورود را در پوشه‌ای نگه می‌دارد که برنامه برای همان حساب می‌سازد؛ نه در <code>~/.codex</code> که برنامهٔ Codex و ویرایشگر شما از آن استفاده می‌کنند. چند حساب ChatGPT هم مثل چند حساب Claude کار می‌کنند.',
  ],
  [
    'Which plans does it work with?',
    'با کدام اشتراک‌ها کار می‌کند؟',
  ],
  [
    '<b>Claude:</b> Pro, Max, Team and Enterprise — the plans that include Claude Code. The free plan doesn’t include Claude Code.',
    '<b>Claude:</b> Pro، Max، Team و Enterprise؛ یعنی اشتراک‌هایی که Claude Code دارند. اشتراک رایگان Claude Code ندارد.',
  ],
  [
    '<b>ChatGPT:</b> every plan with Codex — Free, Go, Plus, Pro, Business, Enterprise and Edu — through your own Codex, signed in with ChatGPT.',
    '<b>ChatGPT:</b> هر اشتراکی که Codex دارد (Free، Go، Plus، Pro، Business، Enterprise و Edu)، از راه Codex خودتان که با ChatGPT وارد شده است.',
  ],
  [
    'Do I need Claude Code?',
    'به Claude Code نیاز دارم؟',
  ],
  [
    'Yes, for your Claude limits: your own Claude Code signs each account in, through your browser, into a config folder the overlay makes for it, and the overlay reads that sign-in. The <code>claude</code> command and the Claude Code extension for VS Code (also in Cursor, Windsurf and VSCodium) both count. Not installed? <em>Sign in to Claude</em> runs Anthropic’s own installer first.',
    'برای سقف‌های Claude، بله. Claude Code خودتان از راه مرورگر هر حساب را در پوشه‌ای که برنامه برایش می‌سازد وارد می‌کند و برنامه همان ورود را می‌خواند. هم دستور <code>claude</code> قبول است و هم افزونهٔ Claude Code برای VS Code (و Cursor، Windsurf و VSCodium). نصب نیست؟ <em>Sign in to Claude</em> اول نصب‌کنندهٔ خود Anthropic را اجرا می‌کند.',
  ],
  [
    'The sign-in your terminals and editor use (<code>~/.claude</code>) stays theirs: the overlay never reads or changes it. An open Claude desktop app can fill gaps for a signed-in account of the same organization — up to ~20 minutes old, without reset times or the split by app.',
    'ورودی که ترمینال و ویرایشگر شما استفاده می‌کنند (<code>~/.claude</code>) برای خودشان می‌ماند؛ برنامه نه آن را می‌خواند و نه تغییرش می‌دهد. برنامهٔ دسکتاپ Claude اگر باز باشد می‌تواند جای خالی داده‌های حساب واردشده از همان سازمان را پر کند؛ تا حدود ۲۰ دقیقه قدیمی و بدون زمان بازنشانی یا تفکیک برنامه‌ها.',
  ],
  [
    'Will it sign me out of Claude Code?',
    'مرا از Claude Code خارج نمی‌کند؟',
  ],
  [
    'No. It never writes or refreshes Claude Code’s token — refresh tokens work only once, so refreshing would sign Claude Code out. When the sign-in expires after hours without use, the overlay starts your own Claude Code hidden with its built-in <code>/usage</code> command, and Claude Code renews its own sign-in. You can switch that off in the menu.',
    'نه. برنامه هرگز توکن Claude Code را نمی‌نویسد و تمدید نمی‌کند، چون توکن تمدید فقط یک بار کار می‌کند و این کار Claude Code را از حساب خارج می‌کرد. وقتی ورود بعد از چند ساعت بی‌استفاده ماندن منقضی شود، برنامه Claude Code خودتان را پنهان با دستور داخلی <code>/usage</code> اجرا می‌کند و Claude Code ورود خودش را تمدید می‌کند. می‌توانید این را در منو خاموش کنید.',
  ],
  [
    'Does it send prompts or use up my limits?',
    'پرامپت می‌فرستد یا از سقف من مصرف می‌کند؟',
  ],
  [
    'It never sends a prompt to a model. It asks for your usage numbers every 3 minutes (1–10 minutes, your choice) — the same request Claude Code’s <code>/usage</code> makes — and backs off when the server asks it to. The background renewal runs Claude Code’s local <code>/usage</code> command, which is handled inside Claude Code and never reaches the model.',
    'هرگز پرامپتی به مدل نمی‌فرستد. هر ۳ دقیقه (۱ تا ۱۰ دقیقه، به انتخاب شما) عددهای مصرف را می‌پرسد؛ همان درخواستی که دستور <code>/usage</code> در Claude Code می‌فرستد، و هر وقت سرور بخواهد فاصله را بیشتر می‌کند. تمدید در پس‌زمینه هم با دستور محلی <code>/usage</code> است که داخل Claude Code انجام می‌شود و به مدل نمی‌رسد.',
  ],
  [
    'What leaves my computer?',
    'چه چیزی از کامپیوترم بیرون می‌رود؟',
  ],
  [
    'Your Claude Code token, in the usage request to <code>api.anthropic.com</code>, and an update check on github.com every 6 hours, which sends nothing about you. With a ChatGPT card, your own Codex asks OpenAI for your limits with its own sign-in — the app itself sends nothing there. Nothing else: no analytics, no crash reports, no servers of ours. This website doesn’t track you either — no cookies, no analytics, no third-party requests.',
    'توکن Claude Code شما در درخواست مصرف به <code>api.anthropic.com</code>، و هر ۶ ساعت یک بررسی نسخهٔ تازه در github.com که چیزی دربارهٔ شما نمی‌فرستد. اگر کارت ChatGPT داشته باشید، Codex خودتان با ورود خودش سقف‌ها را از OpenAI می‌پرسد و خود برنامه چیزی آن‌جا نمی‌فرستد. دیگر هیچ: نه آمارگیری، نه گزارش خطا، نه سروری از ما. این سایت هم شما را ردیابی نمی‌کند؛ بدون کوکی، بدون آمارگیری و بدون درخواست به سایت‌های دیگر.',
  ],
  [
    'Why does Windows or macOS warn me when I open it?',
    'چرا ویندوز یا مک موقع باز کردنش هشدار می‌دهد؟',
  ],
  [
    'The builds aren’t code-signed yet, so Windows SmartScreen and macOS Gatekeeper don’t know them. The steps to open it anyway are next to each <a href="#download">download</a>. The source code and the workflow that builds the installers are public.',
    'فایل‌ها هنوز امضای دیجیتال ندارند، پس SmartScreen ویندوز و Gatekeeper مک آن‌ها را نمی‌شناسند. راه باز کردنشان کنار هر <a href="#download">دانلود</a> نوشته شده است. کد برنامه و روند ساخت فایل‌های نصب عمومی است.',
  ],
  [
    'Can I watch several Claude accounts?',
    'می‌توانم چند حساب Claude را ببینم؟',
  ],
  [
    'Yes. Use <em>Add account (sign in)…</em> or add an existing <code>CLAUDE_CONFIG_DIR</code> folder. Each window checks its own account. <a href="#groups">Auto</a> groups two or more open accounts of the same provider. Choose <a href="#custom-groups">Custom</a> to mix providers, or <em>Free</em> to position each card independently.',
    'بله. از <em>Add account (sign in)…</em> استفاده کنید یا پوشهٔ <code>CLAUDE_CONFIG_DIR</code> موجود را اضافه کنید. هر پنجره فقط حساب خودش را بررسی می‌کند. در حالت <a href="#groups"><em>Auto</em></a> دو یا چند حساب باز از یک سرویس در یک گروه قرار می‌گیرند. برای ترکیب سرویس‌ها <a href="#custom-groups"><em>Custom</em></a> و برای جابه‌جایی مستقل کارت‌ها <em>Free</em> را انتخاب کنید.',
  ],
  [
    'I have one monitor — won’t it cover my work?',
    'فقط یک نمایشگر دارم؛ جلوی کارم را نمی‌گیرد؟',
  ],
  [
    'Give it virtual desktops of its own: menu → <em>Show on desktops…</em> opens a small panel with a checkbox per desktop for each account’s window (Windows; <span class="combo"><kbd>Win</kbd>+<kbd>Ctrl</kbd>+<kbd>D</kbd></span> adds a desktop) — untick the ones you work on, and the overlay stays on the others and comes along when you switch between them; switch there to see your usage. On Windows it then has a taskbar button on the desktop it is on; <em>All desktops</em>, the default, takes it away. On a Mac and on Linux (X11) it stays on the desktop you’re on. You can also lock it so clicks pass through, or make it see-through.',
    'دسکتاپ مجازی جداگانه به آن بدهید: <em>Show on desktops…</em> در منو پنجره‌ای کوچک باز می‌کند که برای پنجرهٔ هر حساب، کنار هر دسکتاپ یک تیک دارد (در ویندوز؛ <span class="combo"><kbd>Win</kbd>+<kbd>Ctrl</kbd>+<kbd>D</kbd></span> دسکتاپ تازه می‌سازد). تیک دسکتاپ‌هایی را که در آن‌ها کار می‌کنید بردارید؛ برنامه روی بقیه می‌ماند و بین آن‌ها با شما می‌آید. برای دیدن مصرف به آن‌جا بروید. در این حالت در ویندوز روی همان دسکتاپ دکمه‌ای در نوار وظیفه دارد؛ <em>All desktops</em> که پیش‌فرض است آن را برمی‌دارد. در مک و لینوکس (X11) روی دسکتاپی که هستید می‌ماند. می‌توانید قفلش کنید تا کلیک‌ها رد شوند، یا نیمه‌شفافش کنید.',
  ],
  [
    'How does it update?',
    'چطور به‌روز می‌شود؟',
  ],
  [
    'It checks GitHub Releases shortly after it starts and then every 6 hours. The Windows installer and the Linux AppImage download a new version in the background and install it when you quit, or at once with <em>Restart to update</em>. The macOS app, the portable exe and the deb package tell you and open the download page.',
    'کمی بعد از شروع و بعد هر ۶ ساعت GitHub Releases را بررسی می‌کند. نصب‌کنندهٔ ویندوز و AppImage لینوکس نسخهٔ تازه را در پس‌زمینه دانلود و موقع بستن برنامه نصب می‌کنند، یا همان لحظه با <em>Restart to update</em>. برنامهٔ مک، نسخهٔ بدون نصب و بستهٔ deb خبرتان می‌کنند و صفحهٔ دانلود را باز می‌کنند.',
  ],
  [
    'How do I remove it?',
    'چطور حذفش کنم؟',
  ],
  [
    'Windows: <em>Settings → Apps</em>; your settings stay in <code>%APPDATA%\\Claude Usage</code> until you delete that folder. macOS: move the app from <em>Applications</em> to the Trash. Linux: delete the AppImage, or <code>sudo apt remove claude-usage</code>.',
    'ویندوز: <em>Settings → Apps</em>؛ تنظیمات شما تا وقتی پوشهٔ <code>%APPDATA%\\Claude Usage</code> را پاک نکنید می‌ماند. مک: برنامه را از <em>Applications</em> به سطل زباله ببرید. لینوکس: فایل AppImage را پاک کنید، یا <code>sudo apt remove claude-usage</code>.',
  ],
  [
    'Is it really free?',
    'واقعاً رایگان است؟',
  ],
  [
    'Yes — free and open source under the MIT licence. Issues and ideas are welcome on <a href="{{repoUrl}}/issues">GitHub</a>.',
    'بله، رایگان و متن‌باز با مجوز MIT. گزارش مشکل و ایده‌هایتان را در <a href="{{repoUrl}}/issues">GitHub</a> بنویسید.',
  ],
  [
    'Keep your limits in sight',
    'سقف مصرفتان را جلوی چشم نگه دارید',
  ],
  [
    'Free, open source, and out of your way until you need it.',
    'رایگان، متن‌باز، و بی‌مزاحمت تا وقتی لازمش دارید.',
  ],
  [
    'Star it on GitHub',
    'ستاره دادن در GitHub',
  ],
  [
    '© {{year}} Masoud Jaafari · <a href="{{repoUrl}}/blob/main/LICENSE">MIT licence</a>',
    '© {{year}} Masoud Jaafari · <a href="{{repoUrl}}/blob/main/LICENSE">مجوز MIT</a>',
  ],
  [
    'aria-label="Project"',
    'aria-label="پروژه"',
  ],
  [
    '>Source code<',
    '>کد برنامه<',
  ],
  [
    '>All releases<',
    '>همهٔ نسخه‌ها<',
  ],
  [
    '>Documentation<',
    '>مستندات (انگلیسی)<',
  ],
  [
    '>Report a problem<',
    '>گزارش مشکل<',
  ],
  [
    'Claude Usage is an independent open-source project. It is not affiliated with, endorsed by or sponsored by Anthropic. Claude is a trademark of Anthropic, PBC, used here only to name the service this app works with.',
    'Claude Usage پروژه‌ای مستقل و متن‌باز است و وابسته به Anthropic، مورد تأیید یا تحت حمایت آن نیست. Claude نشان تجاری شرکت Anthropic, PBC است و این‌جا فقط برای نام بردن از سرویسی آمده که برنامه با آن کار می‌کند.',
  ],
];
