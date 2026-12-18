"""Curriculum catalog for Classes 5–12 and starter study units for LockIN."""

from urllib.parse import quote

CLASS_LEVELS = [f"Class {n}" for n in range(5, 13)]
LANGUAGES = ["English", "Bengali", "Hindi", "Other"]

_MATHS = [
    (
        "Fractions and decimals",
        ["Equivalent fractions have the same value.", "Use a common denominator to add fractions."],
        [
            ("What is 1/4 + 2/4?", "3/4", "3/8", "1/2", "Add the numerators and keep the denominator."),
            ("Which decimal equals 3/10?", "0.3", "0.03", "3.0", "Three tenths is 0.3."),
            ("Which fraction equals 1/2?", "2/4", "1/4", "3/4", "Multiply both parts of 1/2 by 2."),
        ],
    ),
    (
        "Ratios and percentages",
        ["A ratio compares quantities.", "A percentage expresses a quantity out of 100."],
        [
            ("What is 25% of 80?", "20", "25", "40", "A quarter of 80 is 20."),
            ("Simplify 6:9.", "2:3", "3:2", "1:3", "Divide both terms by 3."),
            ("What fraction is 50%?", "1/2", "1/5", "1/4", "50/100 simplifies to 1/2."),
        ],
    ),
    (
        "Integers and expressions",
        ["A negative integer is less than zero.", "Combine like terms by adding their coefficients."],
        [
            ("What is −3 + 7?", "4", "−4", "10", "Move seven steps right from −3."),
            ("Simplify 3x + 2x.", "5x", "6x", "5", "Both terms have the same variable."),
            ("What is (−4) × 3?", "−12", "12", "−7", "A negative times a positive is negative."),
        ],
    ),
    (
        "Linear equations",
        ["An equation stays balanced when you do the same operation on both sides.", "Undo operations to isolate the variable."],
        [
            ("Solve x + 5 = 12.", "x = 7", "x = 17", "x = 5", "Subtract 5 from both sides."),
            ("Solve 3x = 18.", "x = 6", "x = 9", "x = 15", "Divide both sides by 3."),
            ("Solve 2x − 4 = 10.", "x = 7", "x = 3", "x = 14", "Add 4, then divide by 2."),
        ],
    ),
    (
        "Quadratic equations",
        [
            "A quadratic equation can often be solved by factoring it into two brackets.",
            "For x² + bx + c, look for two numbers that multiply to c and add to b.",
            "If (x − 3)(x + 2) = 0, then x = 3 or x = −2.",
        ],
        [
            ("Which pair of numbers factors x² + x − 6?", "−2 and 3", "2 and 3", "−2 and −3", "−2 × 3 = −6 and −2 + 3 = 1."),
            ("Solve (x − 4)(x + 1) = 0.", "x = 4 or x = −1", "x = −4 or x = 1", "x = 4 or x = 1", "Set each bracket to zero: x − 4 = 0 or x + 1 = 0."),
            ("Which factorisation matches x² − 5x + 6?", "(x − 2)(x − 3)", "(x + 2)(x + 3)", "(x − 6)(x + 1)", "−2 and −3 multiply to 6 and add to −5."),
        ],
    ),
    (
        "Sets and functions",
        ["A set is a collection of distinct elements.", "A function assigns exactly one output to each input."],
        [
            ("If A = {1, 2} and B = {2, 3}, what is A ∩ B?", "{2}", "{1, 3}", "{1, 2, 3}", "The intersection contains elements in both sets."),
            ("If f(x) = 2x + 1, what is f(3)?", "7", "6", "5", "Substitute 3 for x."),
            ("Which relation is a function?", "Each input has one output", "An input has two outputs", "Every input has no output", "A function gives each input exactly one output."),
        ],
    ),
    (
        "Matrices",
        ["A matrix is a rectangular array of entries.", "Add matrices of the same dimensions entry by entry."],
        [
            ("How many entries are in a 2 × 3 matrix?", "6", "5", "9", "Multiply the number of rows by columns."),
            ("What is the order of a matrix with 3 rows and 2 columns?", "3 × 2", "2 × 3", "5 × 1", "Matrix order is rows by columns."),
            ("What is the first entry of [1, 2] + [3, 4]?", "4", "3", "6", "Add corresponding entries: 1 + 3."),
        ],
    ),
    (
        "Derivatives",
        ["A derivative measures instantaneous rate of change.", "The power rule gives d(xⁿ)/dx = n xⁿ⁻¹."],
        [
            ("What is the derivative of x²?", "2x", "x", "x³", "Apply the power rule with n = 2."),
            ("What is the derivative of a constant?", "0", "1", "The constant itself", "A constant does not change."),
            ("What is the derivative of x³?", "3x²", "x²", "3x", "Bring down the power and reduce it by one."),
        ],
    ),
]

_SCIENCE = [
    (
        "The water cycle",
        ["Water evaporates, condenses and falls as precipitation.", "Water can collect in rivers, lakes and oceans."],
        [
            ("What is liquid water changing to vapour called?", "Evaporation", "Condensation", "Freezing", "Evaporation changes liquid into gas."),
            ("What forms when water vapour cools into droplets?", "Condensation", "Evaporation", "Melting", "Cooling vapour can form liquid droplets."),
            ("Which is an example of precipitation?", "Rain", "Water vapour", "A lake", "Rain falls from clouds as precipitation."),
        ],
    ),
    (
        "Materials and their properties",
        ["Materials can be grouped by properties such as hardness and transparency.", "A soluble substance can dissolve in a suitable liquid."],
        [
            ("Which material is transparent?", "Clear glass", "Wood", "Cardboard", "Clear glass lets light pass through."),
            ("Which usually dissolves in water?", "Salt", "Sand", "A pebble", "Salt is soluble in water."),
            ("Which is a good conductor of heat?", "Copper", "Wood", "Plastic", "Copper transfers heat readily."),
        ],
    ),
    (
        "Heat and temperature",
        ["Heat transfers from a warmer object to a cooler one.", "Temperature describes how hot or cold something is."],
        [
            ("Which instrument measures temperature?", "Thermometer", "Ruler", "Balance", "A thermometer measures temperature."),
            ("Heat naturally moves from", "Warmer to cooler objects", "Cooler to warmer objects", "Lower to higher mass only", "Heat flows down a temperature difference."),
            ("What is ice changing into water called?", "Melting", "Freezing", "Condensation", "Melting changes a solid into a liquid."),
        ],
    ),
    (
        "Force and pressure",
        ["A force is a push or pull.", "Pressure is force per unit area."],
        [
            ("What is the SI unit of force?", "Newton", "Pascal", "Joule", "Force is measured in newtons."),
            ("For the same force, a smaller area gives", "Higher pressure", "Lower pressure", "Zero pressure", "Pressure equals force divided by area."),
            ("Which can change an object’s motion?", "An unbalanced force", "Balanced forces alone", "Its colour alone", "An unbalanced force can change velocity."),
        ],
    ),
    (
        "Motion and speed",
        ["Speed is distance divided by time.", "Velocity includes direction."],
        [
            ("A car covers 100 m in 20 s. Its speed is", "5 m/s", "20 m/s", "2000 m/s", "Divide distance by time."),
            ("Which quantity includes direction?", "Velocity", "Speed", "Distance", "Velocity describes speed in a direction."),
            ("Acceleration is the rate of change of", "Velocity", "Mass", "Distance only", "Acceleration measures velocity change per unit time."),
        ],
    ),
    (
        "Electric circuits",
        ["Current is the flow of electric charge.", "Ohm’s law for an ohmic conductor is V = IR."],
        [
            ("What is the unit of current?", "Ampere", "Volt", "Ohm", "Current is measured in amperes."),
            ("If V = 6 V and R = 3 Ω, what is I?", "2 A", "3 A", "18 A", "Use I = V/R."),
            ("In a series circuit, current is", "The same through each component", "Different in every component", "Always zero", "A series circuit has one path for current."),
        ],
    ),
    (
        "Scientific measurement",
        ["A measurement includes a number and a unit.", "Repeat measurements to estimate variation."],
        [
            ("What is the SI unit of length?", "Metre", "Kilogram", "Second", "The metre is the SI base unit of length."),
            ("Why repeat a measurement?", "To assess variation", "To change the unit", "To remove all uncertainty", "Repeated readings help reveal variation."),
            ("Which is a measurement with a unit?", "4.2 cm", "About four", "Long", "A measurement states a value and its unit."),
        ],
    ),
    (
        "Scientific evidence",
        ["A hypothesis is a testable proposed explanation.", "A fair comparison changes one factor while controlling others."],
        [
            ("A hypothesis should be", "Testable", "Always correct", "Impossible to observe", "A hypothesis can be evaluated using evidence."),
            ("What is a control variable?", "A factor kept constant", "The result measured", "The factor deliberately changed", "Keeping it constant helps a fair comparison."),
            ("What supports a scientific conclusion?", "Relevant evidence", "A popular guess", "A decorative graph", "Conclusions should follow from evidence."),
        ],
    ),
]

_ENGLISH = [
    (
        "Nouns and pronouns",
        ["A noun names a person, place, thing or idea.", "A pronoun can replace a noun in a sentence."],
        [
            ("Which word is a noun in “The dog runs”?", "dog", "runs", "the", "Dog names an animal."),
            ("Which word can replace “the river” in “The river is wide”?", "It", "Wide", "Is", "It is a pronoun replacing a singular thing."),
            ("Which word names an idea?", "Kindness", "Blue", "Quickly", "Kindness is an abstract noun."),
        ],
    ),
    (
        "Verbs and sentence tense",
        ["A verb expresses an action or state.", "Tense helps show when something happens."],
        [
            ("Which word is the verb in “They played outside”?", "played", "They", "outside", "Played expresses the action."),
            ("Which sentence is in the past tense?", "I walked home.", "I walk home.", "I will walk home.", "Walked is the past form."),
            ("Choose the correct form: “She ___ every day.”", "reads", "read", "reading", "A singular third-person subject takes reads in the simple present."),
        ],
    ),
    (
        "Reading for meaning",
        ["The main idea expresses the central point of a passage.", "An inference combines clues from the text with reasoning."],
        [
            ("What is the main idea of a passage?", "Its central point", "Its longest word", "Its last punctuation mark", "The main idea connects the important details."),
            ("A traveller closes the shutters after hearing thunder. What can you infer?", "A storm may be approaching", "The room is a library", "The traveller is asleep", "Thunder provides a clue about the weather."),
            ("Which best supports an inference?", "A relevant detail from the text", "An unrelated opinion", "The page number alone", "Textual evidence supports an inference."),
        ],
    ),
    (
        "Argument and evidence",
        ["A claim states a position.", "Evidence supports a claim, and reasoning explains the link."],
        [
            ("What is a claim in an argument?", "A position being defended", "A page number", "A quotation without context", "The claim is the argument’s position."),
            ("Which is strongest evidence for a claim about attendance?", "Relevant attendance records", "An unrelated story", "A decorative heading", "Relevant records can support the claim."),
            ("What does reasoning do?", "Connects evidence to the claim", "Replaces all evidence", "Lists only titles", "Reasoning explains why the evidence matters."),
        ],
    ),
]

_ENTRIES: dict[str, dict] = {}


def _register(subject: str, units: list, grades=None, from_grade: int = 5, to_grade: int = 12):
    _ENTRIES[subject] = {
        "units": units,
        "grades": grades if grades is not None else [0] * 8,
        "from": from_grade,
        "to": to_grade,
    }


_register("Mathematics", _MATHS, [0, 1, 2, 3, 3, 4, 5, 6])
_register("Science", _SCIENCE, [0, 1, 2, 3, 4, 5, 6, 7])
_register("English", _ENGLISH, [0, 0, 1, 1, 2, 2, 3, 3])

_MIDDLE = [0, 0, 1, 1, 1, 1, 1, 1]
_register(
    "Hindi",
    [
        (
            "संज्ञा और सर्वनाम",
            ["संज्ञा किसी व्यक्ति, स्थान, वस्तु या भाव का नाम है।", "सर्वनाम संज्ञा के स्थान पर आता है।"],
            [
                ("“दिल्ली भारत की राजधानी है” में नगर का नाम कौन सा है?", "दिल्ली", "भारत", "राजधानी", "दिल्ली एक नगर का नाम है।"),
                ("“वह स्कूल गया” में सर्वनाम कौन सा है?", "वह", "स्कूल", "गया", "वह संज्ञा के स्थान पर आया है।"),
                ("भाववाचक संज्ञा कौन सी है?", "मिठास", "कुर्सी", "मेज़", "मिठास एक भाव या गुण का नाम है।"),
            ],
        ),
        (
            "क्रिया और काल",
            ["क्रिया किसी काम या अवस्था को बताती है।", "काल से काम के समय का पता चलता है।"],
            [
                ("“चिड़िया उड़ती है” में क्रिया क्या है?", "उड़ती है", "चिड़िया", "है", "उड़ती है काम को बताता है।"),
                ("कौन सा वाक्य भूतकाल में है?", "वह गया।", "वह जाता है।", "वह जाएगा।", "गया बीते समय को बताता है।"),
                ("“मैं कल जाऊँगा” का काल क्या है?", "भविष्यकाल", "भूतकाल", "वर्तमान काल", "जाऊँगा भविष्य की क्रिया है।"),
            ],
        ),
    ],
    _MIDDLE,
)
_register(
    "Bengali",
    [
        (
            "বিশেষ্য ও সর্বনাম",
            ["বিশেষ্য কোনো নাম বোঝায়।", "সর্বনাম বিশেষ্যের পরিবর্তে ব্যবহৃত হয়।"],
            [
                ("“ঢাকা একটি শহর” বাক্যে শহরের নাম কোনটি?", "ঢাকা", "একটি", "শহর", "ঢাকা একটি শহরের নাম।"),
                ("“সে স্কুলে যায়” বাক্যে সর্বনাম কোনটি?", "সে", "স্কুলে", "যায়", "সে বিশেষ্যের পরিবর্তে এসেছে।"),
                ("কোনটি ভাববাচক বিশেষ্য?", "আনন্দ", "বই", "কলম", "আনন্দ একটি অনুভূতির নাম।"),
            ],
        ),
        (
            "ক্রিয়া ও কাল",
            ["ক্রিয়া কাজ বা অবস্থা বোঝায়।", "কাল কাজের সময় নির্দেশ করে।"],
            [
                ("“পাখি ওড়ে” বাক্যে ক্রিয়া কোনটি?", "ওড়ে", "পাখি", "কোনোটিই নয়", "ওড়ে কাজ বোঝায়।"),
                ("কোন বাক্য অতীত কাল বোঝায়?", "সে গেল।", "সে যায়।", "সে যাবে।", "গেল অতীতের কাজ বোঝায়।"),
                ("“আমি যাব” কোন কাল?", "ভবিষ্যৎ", "অতীত", "বর্তমান", "যাব ভবিষ্যৎ বোঝায়।"),
            ],
        ),
    ],
    _MIDDLE,
)
_register(
    "Sanskrit",
    [
        (
            "शब्द और क्रिया",
            ["संज्ञा किसी व्यक्ति या वस्तु का नाम बताती है।", "क्रिया कार्य बताती है।"],
            [
                ("“बालकः पठति” में क्रिया क्या है?", "पठति", "बालकः", "कोई नहीं", "पठति का अर्थ पढ़ता है।"),
                ("“पुस्तकम्” का अर्थ क्या है?", "किताब", "वृक्ष", "विद्यालय", "पुस्तकम् का अर्थ किताब है।"),
                ("“गच्छति” का अर्थ क्या है?", "जाता है", "पढ़ता है", "खाता है", "गच्छति जाने की क्रिया है।"),
            ],
        ),
        (
            "वचन और क्रिया",
            ["संस्कृत में एकवचन, द्विवचन और बहुवचन होते हैं।", "क्रिया का रूप वचन के अनुसार बदलता है।"],
            [
                ("“बालकौ” कौन सा वचन है?", "द्विवचन", "एकवचन", "बहुवचन", "बालकौ दो बालकों को बताता है।"),
                ("“पठामि” का अर्थ क्या है?", "मैं पढ़ता हूँ", "वह पढ़ता है", "वे पढ़ते हैं", "पठामि उत्तम पुरुष एकवचन है।"),
                ("“फलानि” कौन सा वचन है?", "बहुवचन", "एकवचन", "द्विवचन", "फलानि अनेक फलों को बताता है।"),
            ],
        ),
    ],
    _MIDDLE,
)
_register(
    "Urdu",
    [
        (
            "اسم اور فعل",
            ["اسم کسی شخص، جگہ، چیز یا خیال کا نام ہے۔", "فعل کسی کام یا حالت کو ظاہر کرتا ہے۔"],
            [
                ("“طالب علم پڑھتا ہے” میں فعل کون سا ہے؟", "پڑھتا ہے", "طالب علم", "ہے", "پڑھتا ہے کام کو ظاہر کرتا ہے۔"),
                ("کون سا لفظ اسم ہے؟", "کتاب", "آہستہ", "جلد", "کتاب ایک چیز کا نام ہے۔"),
                ("“وہ گھر گیا” میں ضمیر کون سی ہے؟", "وہ", "گھر", "گیا", "وہ اسم کی جگہ استعمال ہوا ہے۔"),
            ],
        ),
        (
            "زمانہ اور معنی",
            ["فعل کا زمانہ کام کا وقت بتاتا ہے۔", "مترادف الفاظ کے معنی ملتے جلتے ہیں۔"],
            [
                ("کون سا جملہ ماضی میں ہے؟", "وہ گیا۔", "وہ جاتا ہے۔", "وہ جائے گا۔", "گیا ماضی کا فعل ہے۔"),
                ("“خوشی” کا مترادف کیا ہے؟", "مسرت", "غم", "غصہ", "مسرت خوشی کے قریب معنی رکھتا ہے۔"),
                ("“اندھیرا” کا متضاد کیا ہے؟", "اجالا", "رات", "سایہ", "اجالا اندھیرے کے برعکس ہے۔"),
            ],
        ),
    ],
    _MIDDLE,
)

_VOCABULARY = {
    "Assamese": ["পানী", "কিতাপ", "সূৰ্য"],
    "Tamil": ["தண்ணீர்", "புத்தகம்", "சூரியன்"],
    "Telugu": ["నీరు", "పుస్తకం", "సూర్యుడు"],
    "Marathi": ["पाणी", "पुस्तक", "सूर्य"],
    "Gujarati": ["પાણી", "પુસ્તક", "સૂર્ય"],
    "Punjabi": ["ਪਾਣੀ", "ਕਿਤਾਬ", "ਸੂਰਜ"],
    "Malayalam": ["വെള്ളം", "പുസ്തകം", "സൂര്യൻ"],
    "Kannada": ["ನೀರು", "ಪುಸ್ತಕ", "ಸೂರ್ಯ"],
    "Odia": ["ପାଣି", "ବହି", "ସୂର୍ଯ୍ୟ"],
    "French": ["eau", "livre", "soleil"],
    "German": ["Wasser", "Buch", "Sonne"],
}
for _lang, _words in _VOCABULARY.items():
    _meanings = ["water", "book", "sun"]
    _register(
        _lang,
        [
            (
                "Everyday vocabulary",
                [
                    " ".join(f"{w} means {m}." for w, m in zip(_words, _meanings)),
                    "Say each word and recall its meaning before checking.",
                ],
                [
                    (f"What does “{w}” mean?", _meanings[i], _meanings[(i + 1) % 3], _meanings[(i + 2) % 3], f"“{w}” means {_meanings[i]}.")
                    for i, w in enumerate(_words)
                ],
            )
        ],
    )

_OTHER_SUBJECTS = [
    ("Social Studies", 5, 10, "Maps and government", ["Maps use symbols and keys.", "A constitution sets out basic rules for government."], [
        ("Which direction is opposite north?", "South", "East", "West", "South is opposite north."),
        ("What does a map key explain?", "Map symbols", "Tomorrow’s weather", "The age of a map", "A key explains the symbols used."),
        ("Which institution makes laws?", "Legislature", "Library", "Court", "A legislature debates and makes laws."),
    ]),
    ("Computer Studies", 5, 10, "Algorithms and variables", ["An algorithm is a sequence of steps.", "A variable holds a value used by a program."], [
        ("What is an algorithm?", "A sequence of steps", "A screen colour", "A file name", "An algorithm describes steps to solve a problem."),
        ("Which structure repeats steps?", "Loop", "Comment", "Variable name", "A loop repeats instructions."),
        ("If x = 4, what is x + 2?", "6", "8", "2", "Add 2 to the stored value."),
    ]),
    ("Art", 5, 12, "Colour and composition", ["Line, shape and colour are elements of art.", "Composition is the arrangement of elements."], [
        ("Which are traditional primary paint colours?", "Red, yellow and blue", "Green, orange and purple", "Black, white and grey", "These are primaries in the traditional paint model."),
        ("What is composition?", "Arrangement of elements", "Price of paint", "A type of frame", "Composition describes how visual parts are arranged."),
        ("Which colour is usually called warm?", "Orange", "Blue", "Violet", "Orange is generally grouped with warm colours."),
    ]),
    ("Physical Education", 5, 12, "Fitness and movement", ["A warm-up prepares the body for activity.", "Endurance helps sustain activity over time."], [
        ("What is the purpose of a warm-up?", "Prepare for activity", "Replace rest", "Measure height", "A warm-up gradually prepares the body."),
        ("Which activity builds aerobic endurance?", "Steady cycling", "Sitting quietly", "Reading", "Continuous cycling can improve endurance."),
        ("Why drink water during activity?", "Stay hydrated", "Increase shoe size", "Replace every meal", "Water helps replace fluid lost through sweat."),
    ]),
    ("Music", 5, 12, "Rhythm and melody", ["Rhythm describes patterns of duration.", "Melody is a sequence of pitches."], [
        ("What is a melody?", "A sequence of pitches", "A pause only", "The size of a drum", "Melody combines pitches into a musical line."),
        ("What does tempo describe?", "Speed of the beat", "Pitch of one note", "Instrument colour", "Tempo tells how fast or slow the beat is."),
        ("What is a rest in notation?", "A period of silence", "A louder note", "A higher pitch", "A rest represents silence for a duration."),
    ]),
    ("General Knowledge", 5, 12, "Places and reliable facts", ["Maps help locate places.", "Check facts against relevant sources."], [
        ("What is the capital of India?", "New Delhi", "Mumbai", "Kolkata", "New Delhi is the capital of India."),
        ("Which ocean lies south of India?", "Indian Ocean", "Atlantic Ocean", "Arctic Ocean", "India borders the Indian Ocean."),
        ("Which source best checks an official statistic?", "The issuing agency", "An anonymous rumour", "An unrelated story", "The issuing agency provides the original statistic."),
    ]),
    ("History", 9, 12, "Historical sources", ["Primary sources come from the period being studied.", "Historians compare sources and their context."], [
        ("Which is a primary source for a past event?", "A letter written at the time", "A modern textbook summary", "A recent quiz", "A contemporary letter comes from the period."),
        ("What does chronology arrange?", "Events in time order", "Places by height", "Words by length", "Chronology puts events in time order."),
        ("Why compare sources?", "To assess evidence and perspective", "To make dates disappear", "To avoid context", "Sources can differ in perspective and detail."),
    ]),
    ("Geography", 9, 12, "Maps and geographical patterns", ["Latitude measures position north or south of the Equator.", "Scale relates map distance to actual distance."], [
        ("What is latitude 0°?", "Equator", "Prime Meridian", "North Pole", "The Equator is at 0° latitude."),
        ("What does map scale show?", "Map distance compared with real distance", "Only direction", "Only elevation", "Scale converts map measurements to real distances."),
        ("Which line is at 0° longitude?", "Prime Meridian", "Equator", "Tropic of Cancer", "The Prime Meridian is the reference for longitude."),
    ]),
    ("Civics", 9, 10, "Democratic institutions", ["A constitution defines fundamental institutions and rules.", "Elections allow voters to choose representatives."], [
        ("What is a constitution?", "A framework of government", "A weather report", "A map", "A constitution sets out fundamental rules."),
        ("What do elections allow voters to choose?", "Representatives", "Rainfall", "Court verdicts", "Elections select representatives."),
        ("Which institution interprets laws?", "Judiciary", "Library", "School council", "Courts interpret and apply laws."),
    ]),
    ("Physics", 9, 12, "Motion and forces", ["Velocity includes direction.", "Acceleration is change in velocity per unit time."], [
        ("A body travels 60 m in 12 s. Its average speed is", "5 m/s", "12 m/s", "720 m/s", "Average speed is distance divided by time."),
        ("Which quantity includes direction?", "Velocity", "Speed", "Mass", "Velocity describes speed in a direction."),
        ("What can change velocity?", "A net force", "Balanced forces alone", "Colour alone", "A net force produces acceleration."),
    ]),
    ("Chemistry", 9, 12, "Atoms and chemical changes", ["An atom contains a nucleus and electrons.", "Chemical changes rearrange atoms into new substances."], [
        ("Which particle has negative charge?", "Electron", "Proton", "Neutron", "Electrons carry negative charge."),
        ("Atomic number counts", "Protons", "Neutrons only", "All particles", "The atomic number is the number of protons."),
        ("Which is a chemical change?", "Iron rusting", "Ice melting", "Paper folding", "Rusting forms new substances."),
    ]),
    ("Biology", 9, 12, "Cells and their parts", ["Cells are the basic units of living organisms.", "The cell membrane helps regulate movement of substances."], [
        ("What is the basic unit of living organisms?", "Cell", "Tissue", "Organ", "Cells are the basic units of life."),
        ("Which structure regulates movement into and out of a cell?", "Cell membrane", "Nucleus", "Ribosome", "The membrane is selectively permeable."),
        ("Where is most DNA in a typical animal cell?", "Nucleus", "Cell membrane", "Cytoplasm only", "Most DNA is in the nucleus."),
    ]),
    ("Economics", 9, 12, "Scarcity and choice", ["Resources are limited relative to wants.", "Opportunity cost is the next best alternative forgone."], [
        ("What does scarcity describe?", "Limited resources relative to wants", "Unlimited resources", "A fixed price", "Scarcity makes choices necessary."),
        ("What is opportunity cost?", "The next best alternative forgone", "Every expense added together", "The selling price only", "It is the value of the next best option given up."),
        ("If price rises and other factors stay equal, quantity demanded usually", "Falls", "Rises", "Always stays equal", "The law of demand describes this usual relationship."),
    ]),
    ("Computer Science", 11, 12, "Programming logic", ["Variables store values.", "Conditions and loops control the flow of a program."], [
        ("If x = 5, what is x × 2?", "10", "7", "3", "Multiply the stored value by 2."),
        ("Which structure repeats instructions?", "Loop", "Assignment", "Comment", "A loop repeats a block of instructions."),
        ("What does a Boolean value represent?", "True or false", "Any whole number", "A paragraph", "A Boolean has two logical values."),
    ]),
    ("Information Technology", 9, 12, "Digital documents", ["A spreadsheet stores data in cells.", "A formula can calculate a result from cell values."], [
        ("What is a spreadsheet cell?", "An intersection of a row and column", "A whole workbook", "A chart title", "A cell sits at a row and column intersection."),
        ("Which formula commonly adds A1 and A2?", "=A1+A2", "A1:A2 only", "A1-A2", "The plus sign adds the two values."),
        ("Which chart compares categories well?", "Bar chart", "A paragraph", "A page number", "Bars make category values easy to compare."),
    ]),
    ("Accountancy", 11, 12, "Accounting basics", ["Assets are resources controlled by a business.", "The accounting equation is assets = capital + liabilities."], [
        ("Which is a business asset?", "Cash", "A loan owed", "An unpaid expense", "Cash is a resource of the business."),
        ("Assets equal", "Capital plus liabilities", "Capital minus liabilities", "Revenue minus expenses", "The accounting equation balances assets and claims."),
        ("A liability is", "An amount owed", "Cash on hand", "An owner’s drawing", "A liability is an obligation."),
    ]),
    ("Business Studies", 11, 12, "Business functions", ["Management coordinates resources.", "Marketing identifies and serves customer needs."], [
        ("What does planning involve?", "Setting objectives and actions", "Only recording cash", "Removing all goals", "Planning sets goals and ways to achieve them."),
        ("What is marketing concerned with?", "Customer needs", "Only factory repairs", "Only tax collection", "Marketing connects offerings to customer needs."),
        ("Which function recruits employees?", "Human resources", "Production only", "Inventory counting", "Human resources handles recruitment."),
    ]),
    ("Entrepreneurship", 11, 12, "Business ideas", ["A business idea can address a customer need.", "A plan outlines goals, costs and customers."], [
        ("What should an idea address?", "A customer need", "Only a logo colour", "An unrelated rumour", "A useful idea meets a need."),
        ("What is a business plan?", "An outline of goals and operations", "A receipt", "A product label only", "A plan describes how a business will operate."),
        ("What does a cost estimate help measure?", "Expected spending", "Customer age only", "The number of letters", "Costs help estimate needed resources."),
    ]),
    ("Political Science", 11, 12, "State and government", ["The state has institutions that exercise public authority.", "A constitution sets fundamental rules."], [
        ("What is a constitution?", "A framework of fundamental rules", "A budget only", "A speech only", "It establishes core rules and institutions."),
        ("Which branch interprets law?", "Judiciary", "Executive", "Legislature", "Courts interpret and apply law."),
        ("What is federalism?", "Division of powers between levels of government", "One election only", "A type of map", "Federal systems divide powers between levels."),
    ]),
    ("Psychology", 11, 12, "Learning and memory", ["Memory involves encoding, storage and retrieval.", "Attention selects information for processing."], [
        ("What is retrieval?", "Accessing stored information", "Storing a new fact only", "Measuring height", "Retrieval brings stored information to mind."),
        ("What is attention?", "Selecting information for processing", "All information equally", "A type of muscle", "Attention focuses processing on selected information."),
        ("What is encoding?", "Processing information for memory", "Forgetting a name", "Reading a clock", "Encoding prepares information for storage."),
    ]),
    ("Sociology", 11, 12, "Society and social groups", ["Social institutions organize recurring patterns of life.", "Social norms guide behaviour within groups."], [
        ("What is a social norm?", "A shared expectation of behaviour", "A weather pattern", "A chemical element", "Norms guide expected behaviour."),
        ("Which is a social institution?", "Family", "A single pencil", "A cloud", "Families organize enduring social relationships."),
        ("What is socialization?", "Learning social norms and roles", "Measuring temperature", "Changing a colour", "Socialization helps people learn social practices."),
    ]),
    ("Legal Studies", 11, 12, "Law and institutions", ["Laws are rules recognized by public institutions.", "Courts interpret and apply law."], [
        ("Which institution interprets law?", "Court", "Library", "Market", "Courts interpret and apply law."),
        ("What is a constitution?", "A fundamental legal framework", "A private receipt", "A weather report", "A constitution establishes fundamental rules."),
        ("What does a contract generally describe?", "An agreement with legal obligations", "A map symbol", "A scientific unit", "A contract creates legal obligations when valid."),
    ]),
    ("Philosophy", 11, 12, "Arguments and reasoning", ["A premise supports a conclusion.", "An argument links reasons to a conclusion."], [
        ("What is a premise?", "A reason offered in support", "The title only", "A page number", "A premise provides support for a conclusion."),
        ("What is a conclusion?", "The claim the argument supports", "Every word in a text", "A source date", "The conclusion is what the argument aims to establish."),
        ("What makes a deductive argument valid?", "The conclusion follows from the premises", "The topic is popular", "The conclusion is long", "Validity concerns the logical relation."),
    ]),
    ("Education", 11, 12, "Teaching and learning", ["Learning objectives describe intended outcomes.", "Formative assessment informs ongoing learning."], [
        ("What is a learning objective?", "An intended learning outcome", "A room number", "A textbook cover", "Objectives state what learners should achieve."),
        ("When is formative assessment used?", "During learning", "Only years later", "Before a course exists only", "It informs improvement during learning."),
        ("What is feedback for?", "Helping learners improve", "Replacing all practice", "Ranking every learner", "Feedback guides subsequent learning."),
    ]),
    ("Environmental Studies", 5, 12, "Resources and ecosystems", ["Renewable resources can be replenished naturally.", "An ecosystem includes organisms and their environment."], [
        ("Which is renewable?", "Sunlight", "Coal", "Petroleum", "Sunlight is continually available from the Sun."),
        ("What is an ecosystem?", "Organisms and their environment", "One rock only", "A map legend", "An ecosystem includes living and nonliving parts."),
        ("Which action reduces waste?", "Reusing a container", "Discarding a reusable container", "Buying extra packaging", "Reuse extends the life of materials."),
    ]),
    ("Fine Arts", 11, 12, "Visual composition", ["Value describes lightness and darkness.", "Contrast can guide attention in a composition."], [
        ("What does value describe?", "Lightness or darkness", "The price only", "The canvas size", "Value is the relative lightness or darkness."),
        ("What is contrast?", "A difference between elements", "A frame material", "A brush size", "Contrast highlights differences."),
        ("What can guide a viewer’s attention?", "A focal point", "A price tag", "The artist’s address", "A focal point attracts attention."),
    ]),
    ("Informatics Practices", 11, 12, "Tabular data", ["A table organizes data into rows and columns.", "A filter selects records matching a condition."], [
        ("What does a row usually represent?", "One record", "All column names only", "A chart axis", "A row typically contains one record."),
        ("What does filtering do?", "Selects matching records", "Deletes every record", "Renames every column", "A filter selects data meeting a condition."),
        ("Which is a column in a marks table?", "Subject", "One complete student record", "The workbook", "A column holds values for one field."),
    ]),
    ("Social Science", 5, 12, "Society and maps", ["A map represents a place.", "Citizens participate in public life in many ways."], [
        ("What does a map key explain?", "Symbols", "Weather only", "A population total", "A key explains map symbols."),
        ("Which direction is opposite east?", "West", "North", "South", "West is opposite east."),
        ("What is an election used for?", "Choosing representatives", "Measuring distance", "Drawing maps", "Voters choose representatives in elections."),
    ]),
    ("Applied Mathematics", 11, 12, "Descriptive statistics", ["The mean is the sum divided by the number of values.", "The median is the middle value after ordering."], [
        ("What is the mean of 2, 4 and 6?", "4", "3", "6", "The sum is 12, and 12 divided by 3 is 4."),
        ("What is the median of 1, 3 and 8?", "3", "1", "8", "The middle ordered value is 3."),
        ("What is the range of 2, 5 and 9?", "7", "5", "16", "Subtract the minimum from the maximum."),
    ]),
    ("Home Science", 9, 12, "Resources and nutrition", ["A balanced diet includes varied food groups.", "Household planning considers time and resources."], [
        ("Which nutrient helps build body tissues?", "Protein", "Water only", "Fibre only", "Protein supplies amino acids for tissues."),
        ("What can a budget help track?", "Income and spending", "Weather only", "A recipe name", "A budget organizes expected income and expenses."),
        ("Which food is a common source of fibre?", "Whole grains", "Sugar", "Oil", "Whole grains contain dietary fibre."),
    ]),
    ("Agriculture", 9, 12, "Soil and crops", ["Soil contains minerals, organic matter, water and air.", "Different crops suit different growing conditions."], [
        ("What does organic matter contribute to soil?", "Decomposed plant and animal material", "Only stones", "Only water", "Organic matter includes material from living things."),
        ("What does irrigation provide?", "Water to crops", "A harvest date", "A soil colour", "Irrigation supplies water to growing areas."),
        ("Which can affect crop choice?", "Climate and soil", "Only a label colour", "Only a field name", "Crops differ in their growing requirements."),
    ]),
    ("Environmental Science", 9, 12, "Ecosystems and resources", ["An ecosystem includes living and nonliving parts.", "Renewable resources can be replenished naturally."], [
        ("Which is a renewable energy source?", "Sunlight", "Coal", "Petroleum", "Solar energy comes from the Sun."),
        ("Which is a nonliving ecosystem component?", "Water", "Grass", "A bird", "Water is an abiotic component."),
        ("What does biodiversity describe?", "Variety of life", "Only rainfall", "Only soil colour", "Biodiversity is the variety of living organisms."),
    ]),
    ("Dance", 5, 12, "Rhythm and movement", ["Dance uses movement in space and time.", "A beat is a steady pulse."], [
        ("What is a beat?", "A steady pulse", "A costume", "A stage curtain", "A beat is the underlying pulse."),
        ("Which term describes movement speed?", "Tempo", "Costume", "Scenery", "Tempo describes the speed of a beat."),
        ("What does a formation describe?", "The arrangement of dancers", "A song title", "A shoe size", "Formation describes dancers’ positions in space."),
    ]),
    ("Drama and Theatre", 5, 12, "Stage storytelling", ["A scene is a part of a dramatic work.", "Actors use voice and movement to convey character."], [
        ("What are stage directions?", "Notes about action and movement", "A ticket price", "An audience list", "Stage directions guide performance."),
        ("What is dialogue?", "Words spoken by characters", "A stage floor", "A costume", "Dialogue is the characters’ spoken exchange."),
        ("What does a scene describe?", "A part of a play", "A theatre ticket", "A lighting cable", "A play is often divided into scenes."),
    ]),
    ("Design", 5, 12, "Design and function", ["A design responds to a need.", "A prototype is an early model used for feedback."], [
        ("What is a prototype?", "An early model", "A final price only", "A material colour", "A prototype helps explore a design."),
        ("What does function describe?", "What a design does", "Only its colour", "Only its title", "Function describes intended use."),
        ("Why collect feedback?", "To improve the design", "To remove every goal", "To avoid users", "Feedback can identify changes to make."),
    ]),
    ("Media Studies", 9, 12, "Audience and messages", ["Media messages are created for audiences.", "A source should be checked in context."], [
        ("Who is an audience?", "People a message reaches", "Only its author", "A camera setting", "An audience receives a message."),
        ("What does a headline do?", "Summarizes or frames a story", "Proves every claim", "Names every source", "A headline introduces and frames a story."),
        ("How can a claim be checked?", "Compare relevant sources", "Count its colours", "Ignore its evidence", "Relevant sources help verify a claim."),
    ]),
    ("Fashion Studies", 11, 12, "Textiles and design", ["Textiles can be made from natural or manufactured fibres.", "A design considers material, function and appearance."], [
        ("Which is a natural fibre?", "Cotton", "Polyester", "Nylon", "Cotton comes from a plant."),
        ("What is a textile?", "A material made from fibres", "A price tag", "A button size", "Textiles include woven and knitted materials."),
        ("Why consider fabric properties?", "To choose a material suited to use", "To ignore function", "To replace measurements", "Properties influence suitability."),
    ]),
    ("Engineering Graphics", 11, 12, "Technical drawing", ["Orthographic views show an object from different directions.", "Dimensions communicate size."], [
        ("What does a dimension show?", "A measurement", "A material price", "A colour name", "Dimensions specify sizes."),
        ("Which is an orthographic view?", "Front view", "A photograph only", "A colour swatch", "Front, top and side are common views."),
        ("What does drawing scale describe?", "Drawing size relative to actual size", "The paper colour", "The number of views", "Scale relates drawing and real dimensions."),
    ]),
]

for _subj, _f, _t, _title, _notes, _qs in _OTHER_SUBJECTS:
    _register(_subj, [(_title, _notes, _qs)], None, _f, _t)

_LEGACY_CLASS10_MATH = {
    0: ("factor-signs", "Sign errors with mixed factor pairs"),
    1: ("zero-product", "Applying the zero product rule"),
    2: ("negative-sum", "Keeping signs straight with two negative factors"),
}


def subjects_for(level: str) -> list[str]:
    try:
        grade = int(str(level).replace("Class ", "").strip())
    except ValueError:
        grade = 10
    return sorted(
        subject
        for subject, entry in _ENTRIES.items()
        if entry["from"] <= grade <= entry["to"]
    )


def subjects_by_level() -> dict[str, list[str]]:
    return {level: subjects_for(level) for level in CLASS_LEVELS}


def _rotate_options(options: list[str], shift: int) -> list[str]:
    shift %= len(options)
    return options[shift:] + options[:shift]


def lesson_for(level: str, subject: str, custom_lessons: dict | None = None) -> dict:
    """Return the study unit and multiple-choice check questions for (level, subject)."""
    clean_level = level if level in CLASS_LEVELS else "Class 10"
    grade = int(clean_level.split()[-1])
    available = subjects_for(clean_level)
    entry = _ENTRIES.get(subject) if subject in available else None
    custom = (custom_lessons or {}).get(f"{clean_level}|{subject}")

    unit_data = None
    if custom:
        unit_data = (custom["title"], custom["notes"], custom["questions"])
    elif entry:
        unit_idx = entry["grades"][grade - 5]
        unit_data = entry["units"][unit_idx]

    if not unit_data:
        return {
            "level": clean_level,
            "subject": subject,
            "title": subject,
            "topic": "Add a starter topic",
            "notes": [],
            "questions": [],
            "isCustom": False,
        }

    title, notes, raw_questions = unit_data
    legacy = clean_level == "Class 10" and subject == "Mathematics" and not custom
    questions = []
    for index, row in enumerate(raw_questions):
        prompt, correct, wrong_a, wrong_b, explain = row[:5]
        opts = [correct, wrong_a, wrong_b]
        if not legacy or index == 0:
            opts = _rotate_options(opts, 1 if legacy else (index + 1) % 3)
        qid = (
            _LEGACY_CLASS10_MATH[index][0]
            if legacy
            else f"c{grade}-{quote(subject.lower(), safe='')}-{index}"
        )
        topic = _LEGACY_CLASS10_MATH[index][1] if legacy else title
        questions.append({
            "id": qid,
            "topic": topic,
            "prompt": prompt,
            "options": opts,
            "answer": opts.index(correct),
            "explain": explain,
        })

    return {
        "level": clean_level,
        "subject": subject,
        "title": title,
        "topic": "Factoring with care: signs and zero products" if legacy else title,
        "notes": list(notes),
        "questions": questions,
        "isCustom": bool(custom),
    }
