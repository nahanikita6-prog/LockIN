import { otherSubjects } from './subjects.js';

// Starter topics for common school subjects. Each unit includes a short lesson
// and questions used by the study flow and practice tests.
const unit = (title, notes, questions) => ({ title, notes, questions });

const maths = [
  unit('Fractions and decimals', ['Equivalent fractions have the same value.', 'Use a common denominator to add fractions.'], [
    ['What is 1/4 + 2/4?', '3/4', '3/8', '1/2', 'Add the numerators and keep the denominator.'],
    ['Which decimal equals 3/10?', '0.3', '0.03', '3.0', 'Three tenths is 0.3.'],
    ['Which fraction equals 1/2?', '2/4', '1/4', '3/4', 'Multiply both parts of 1/2 by 2.'],
  ]),
  unit('Ratios and percentages', ['A ratio compares quantities.', 'A percentage expresses a quantity out of 100.'], [
    ['What is 25% of 80?', '20', '25', '40', 'A quarter of 80 is 20.'],
    ['Simplify 6:9.', '2:3', '3:2', '1:3', 'Divide both terms by 3.'],
    ['What fraction is 50%?', '1/2', '1/5', '1/4', '50/100 simplifies to 1/2.'],
  ]),
  unit('Integers and expressions', ['A negative integer is less than zero.', 'Combine like terms by adding their coefficients.'], [
    ['What is −3 + 7?', '4', '−4', '10', 'Move seven steps right from −3.'],
    ['Simplify 3x + 2x.', '5x', '6x', '5', 'Both terms have the same variable.'],
    ['What is (−4) × 3?', '−12', '12', '−7', 'A negative times a positive is negative.'],
  ]),
  unit('Linear equations', ['An equation stays balanced when you do the same operation on both sides.', 'Undo operations to isolate the variable.'], [
    ['Solve x + 5 = 12.', 'x = 7', 'x = 17', 'x = 5', 'Subtract 5 from both sides.'],
    ['Solve 3x = 18.', 'x = 6', 'x = 9', 'x = 15', 'Divide both sides by 3.'],
    ['Solve 2x − 4 = 10.', 'x = 7', 'x = 3', 'x = 14', 'Add 4, then divide by 2.'],
  ]),
  unit('Quadratic equations', ['A quadratic equation can often be solved by factoring it into two brackets.', 'For x² + bx + c, look for two numbers that multiply to c and add to b.', 'If (x − 3)(x + 2) = 0, then x = 3 or x = −2.'], [
    ['Which pair of numbers factors x² + x − 6?', '−2 and 3', '2 and 3', '−2 and −3', '−2 × 3 = −6 and −2 + 3 = 1.', 'Factoring and sign pairs', 'factor-signs'],
    ['Solve (x − 4)(x + 1) = 0.', 'x = 4 or x = −1', 'x = −4 or x = 1', 'x = 4 or x = 1', 'Set each bracket to zero: x − 4 = 0 or x + 1 = 0.', 'The zero product rule', 'zero-product'],
    ['Which factorisation matches x² − 5x + 6?', '(x − 2)(x − 3)', '(x + 2)(x + 3)', '(x − 6)(x + 1)', '−2 and −3 multiply to 6 and add to −5.', 'Negative signs in factorisation', 'negative-sum'],
  ]),
  unit('Sets and functions', ['A set is a collection of distinct elements.', 'A function assigns exactly one output to each input.'], [
    ['If A = {1, 2} and B = {2, 3}, what is A ∩ B?', '{2}', '{1, 3}', '{1, 2, 3}', 'The intersection contains elements in both sets.'],
    ['If f(x) = 2x + 1, what is f(3)?', '7', '6', '5', 'Substitute 3 for x.'],
    ['Which relation is a function?', 'Each input has one output', 'An input has two outputs', 'Every input has no output', 'A function gives each input exactly one output.'],
  ]),
  unit('Matrices', ['A matrix is a rectangular array of entries.', 'Add matrices of the same dimensions entry by entry.'], [
    ['How many entries are in a 2 × 3 matrix?', '6', '5', '9', 'Multiply the number of rows by columns.'],
    ['What is the order of a matrix with 3 rows and 2 columns?', '3 × 2', '2 × 3', '5 × 1', 'Matrix order is rows by columns.'],
    ['What is the first entry of [1, 2] + [3, 4]?', '4', '3', '6', 'Add corresponding entries: 1 + 3.'],
  ]),
  unit('Derivatives', ['A derivative measures instantaneous rate of change.', 'The power rule gives d(xⁿ)/dx = n xⁿ⁻¹.'], [
    ['What is the derivative of x²?', '2x', 'x', 'x³', 'Apply the power rule with n = 2.'],
    ['What is the derivative of a constant?', '0', '1', 'The constant itself', 'A constant does not change.'],
    ['What is the derivative of x³?', '3x²', 'x²', '3x', 'Bring down the power and reduce it by one.'],
  ]),
];

const science = [
  unit('The water cycle', ['Water evaporates, condenses and falls as precipitation.', 'Water can collect in rivers, lakes and oceans.'], [
    ['What is liquid water changing to vapour called?', 'Evaporation', 'Condensation', 'Freezing', 'Evaporation changes liquid into gas.'],
    ['What forms when water vapour cools into droplets?', 'Condensation', 'Evaporation', 'Melting', 'Cooling vapour can form liquid droplets.'],
    ['Which is an example of precipitation?', 'Rain', 'Water vapour', 'A lake', 'Rain falls from clouds as precipitation.'],
  ]),
  unit('Materials and their properties', ['Materials can be grouped by properties such as hardness and transparency.', 'A soluble substance can dissolve in a suitable liquid.'], [
    ['Which material is transparent?', 'Clear glass', 'Wood', 'Cardboard', 'Clear glass lets light pass through.'],
    ['Which usually dissolves in water?', 'Salt', 'Sand', 'A pebble', 'Salt is soluble in water.'],
    ['Which is a good conductor of heat?', 'Copper', 'Wood', 'Plastic', 'Copper transfers heat readily.'],
  ]),
  unit('Heat and temperature', ['Heat transfers from a warmer object to a cooler one.', 'Temperature describes how hot or cold something is.'], [
    ['Which instrument measures temperature?', 'Thermometer', 'Ruler', 'Balance', 'A thermometer measures temperature.'],
    ['Heat naturally moves from', 'Warmer to cooler objects', 'Cooler to warmer objects', 'Lower to higher mass only', 'Heat flows down a temperature difference.'],
    ['What is ice changing into water called?', 'Melting', 'Freezing', 'Condensation', 'Melting changes a solid into a liquid.'],
  ]),
  unit('Force and pressure', ['A force is a push or pull.', 'Pressure is force per unit area.'], [
    ['What is the SI unit of force?', 'Newton', 'Pascal', 'Joule', 'Force is measured in newtons.'],
    ['For the same force, a smaller area gives', 'Higher pressure', 'Lower pressure', 'Zero pressure', 'Pressure equals force divided by area.'],
    ['Which can change an object’s motion?', 'An unbalanced force', 'Balanced forces alone', 'Its colour alone', 'An unbalanced force can change velocity.'],
  ]),
  unit('Motion and speed', ['Speed is distance divided by time.', 'Velocity includes direction.'], [
    ['A car covers 100 m in 20 s. Its speed is', '5 m/s', '20 m/s', '2000 m/s', 'Divide distance by time.'],
    ['Which quantity includes direction?', 'Velocity', 'Speed', 'Distance', 'Velocity describes speed in a direction.'],
    ['Acceleration is the rate of change of', 'Velocity', 'Mass', 'Distance only', 'Acceleration measures velocity change per unit time.'],
  ]),
  unit('Electric circuits', ['Current is the flow of electric charge.', 'Ohm’s law for an ohmic conductor is V = IR.'], [
    ['What is the unit of current?', 'Ampere', 'Volt', 'Ohm', 'Current is measured in amperes.'],
    ['If V = 6 V and R = 3 Ω, what is I?', '2 A', '3 A', '18 A', 'Use I = V/R.'],
    ['In a series circuit, current is', 'The same through each component', 'Different in every component', 'Always zero', 'A series circuit has one path for current.'],
  ]),
  unit('Scientific measurement', ['A measurement includes a number and a unit.', 'Repeat measurements to estimate variation.'], [
    ['What is the SI unit of length?', 'Metre', 'Kilogram', 'Second', 'The metre is the SI base unit of length.'],
    ['Why repeat a measurement?', 'To assess variation', 'To change the unit', 'To remove all uncertainty', 'Repeated readings help reveal variation.'],
    ['Which is a measurement with a unit?', '4.2 cm', 'About four', 'Long', 'A measurement states a value and its unit.'],
  ]),
  unit('Scientific evidence', ['A hypothesis is a testable proposed explanation.', 'A fair comparison changes one factor while controlling others.'], [
    ['A hypothesis should be', 'Testable', 'Always correct', 'Impossible to observe', 'A hypothesis can be evaluated using evidence.'],
    ['What is a control variable?', 'A factor kept constant', 'The result measured', 'The factor deliberately changed', 'Keeping it constant helps a fair comparison.'],
    ['What supports a scientific conclusion?', 'Relevant evidence', 'A popular guess', 'A decorative graph', 'Conclusions should follow from evidence.'],
  ]),
];

const english = [
  unit('Nouns and pronouns', ['A noun names a person, place, thing or idea.', 'A pronoun can replace a noun in a sentence.'], [
    ['Which word is a noun in “The dog runs”?', 'dog', 'runs', 'the', 'Dog names an animal.'],
    ['Which word can replace “Maya” in “Maya is here”?', 'She', 'Run', 'Here', 'She is a pronoun.'],
    ['Which word names an idea?', 'Kindness', 'Blue', 'Quickly', 'Kindness is an abstract noun.'],
  ]),
  unit('Verbs and sentence tense', ['A verb expresses an action or state.', 'Tense helps show when something happens.'], [
    ['Which word is the verb in “They played outside”?', 'played', 'They', 'outside', 'Played expresses the action.'],
    ['Which sentence is in the past tense?', 'I walked home.', 'I walk home.', 'I will walk home.', 'Walked is the past form.'],
    ['Choose the correct form: “She ___ every day.”', 'reads', 'read', 'reading', 'A singular third-person subject takes reads in the simple present.'],
  ]),
  unit('Reading for meaning', ['The main idea expresses the central point of a passage.', 'An inference combines clues from the text with reasoning.'], [
    ['What is the main idea of a passage?', 'Its central point', 'Its longest word', 'Its last punctuation mark', 'The main idea connects the important details.'],
    ['A character closes a window after thunder. What can you infer?', 'A storm may be approaching', 'The room is a library', 'The character is asleep', 'Thunder provides a clue about the weather.'],
    ['Which best supports an inference?', 'A relevant detail from the text', 'An unrelated opinion', 'The page number alone', 'Textual evidence supports an inference.'],
  ]),
  unit('Argument and evidence', ['A claim states a position.', 'Evidence supports a claim, and reasoning explains the link.'], [
    ['What is a claim in an argument?', 'A position being defended', 'A page number', 'A quotation without context', 'The claim is the argument’s position.'],
    ['Which is strongest evidence for a claim about attendance?', 'Relevant attendance records', 'An unrelated story', 'A decorative heading', 'Relevant records can support the claim.'],
    ['What does reasoning do?', 'Connects evidence to the claim', 'Replaces all evidence', 'Lists only titles', 'Reasoning explains why the evidence matters.'],
  ]),
];

// The grade map selects a starter unit for each class from 5 through 12.
const entries = {};
function register(subject, units, grades = [0, 0, 0, 0, 0, 0, 0, 0], from = 5, to = 12) {
  entries[subject] = { units, grades, from, to };
}
register('Mathematics', maths, [0, 1, 2, 3, 3, 4, 5, 6]);
register('Science', science, [0, 1, 2, 3, 4, 5, 6, 7]);
register('English', english, [0, 0, 1, 1, 2, 2, 3, 3]);

const middle = [0, 0, 1, 1, 1, 1, 1, 1];
register('Hindi', [
  unit('संज्ञा और सर्वनाम', ['संज्ञा किसी व्यक्ति, स्थान, वस्तु या भाव का नाम है।', 'सर्वनाम संज्ञा के स्थान पर आता है।'], [
    ['“दिल्ली भारत की राजधानी है” में नगर का नाम कौन सा है?', 'दिल्ली', 'भारत', 'राजधानी', 'दिल्ली एक नगर का नाम है।'],
    ['“वह स्कूल गया” में सर्वनाम कौन सा है?', 'वह', 'स्कूल', 'गया', 'वह संज्ञा के स्थान पर आया है।'],
    ['भाववाचक संज्ञा कौन सी है?', 'मिठास', 'कुर्सी', 'सीता', 'मिठास एक भाव या गुण का नाम है।'],
  ]),
  unit('क्रिया और काल', ['क्रिया किसी काम या अवस्था को बताती है।', 'काल से काम के समय का पता चलता है।'], [
    ['“सीता पढ़ती है” में क्रिया क्या है?', 'पढ़ती है', 'सीता', 'में', 'पढ़ती है काम को बताता है।'],
    ['कौन सा वाक्य भूतकाल में है?', 'वह गया।', 'वह जाता है।', 'वह जाएगा।', 'गया बीते समय को बताता है।'],
    ['“मैं कल जाऊँगा” का काल क्या है?', 'भविष्यकाल', 'भूतकाल', 'वर्तमान काल', 'जाऊँगा भविष्य की क्रिया है।'],
  ]),
], middle);
register('Bengali', [
  unit('বিশেষ্য ও সর্বনাম', ['বিশেষ্য কোনো নাম বোঝায়।', 'সর্বনাম বিশেষ্যের পরিবর্তে ব্যবহৃত হয়।'], [
    ['“ঢাকা একটি শহর” বাক্যে শহরের নাম কোনটি?', 'ঢাকা', 'একটি', 'শহর', 'ঢাকা একটি শহরের নাম।'],
    ['“সে স্কুলে যায়” বাক্যে সর্বনাম কোনটি?', 'সে', 'স্কুলে', 'যায়', 'সে বিশেষ্যের পরিবর্তে এসেছে।'],
    ['কোনটি ভাববাচক বিশেষ্য?', 'আনন্দ', 'বই', 'কলম', 'আনন্দ একটি অনুভূতির নাম।'],
  ]),
  unit('ক্রিয়া ও কাল', ['ক্রিয়া কাজ বা অবস্থা বোঝায়।', 'কাল কাজের সময় নির্দেশ করে।'], [
    ['“রিমা পড়ে” বাক্যে ক্রিয়া কোনটি?', 'পড়ে', 'রিমা', 'বাক্যে', 'পড়ে কাজ বোঝায়।'],
    ['কোন বাক্য অতীত কাল বোঝায়?', 'সে গেল।', 'সে যায়।', 'সে যাবে।', 'গেল অতীতের কাজ বোঝায়।'],
    ['“আমি যাব” কোন কাল?', 'ভবিষ্যৎ', 'অতীত', 'বর্তমান', 'যাব ভবিষ্যৎ বোঝায়।'],
  ]),
], middle);
register('Sanskrit', [
  unit('शब्द और क्रिया', ['संज्ञा किसी व्यक्ति या वस्तु का नाम बताती है।', 'क्रिया कार्य बताती है।'], [
    ['“बालकः पठति” में क्रिया क्या है?', 'पठति', 'बालकः', 'कोई नहीं', 'पठति का अर्थ पढ़ता है।'],
    ['“बालिका” का अर्थ क्या है?', 'लड़की', 'पुस्तक', 'विद्यालय', 'बालिका का अर्थ लड़की है।'],
    ['“गच्छति” का अर्थ क्या है?', 'जाता है', 'पढ़ता है', 'खाता है', 'गच्छति जाने की क्रिया है।'],
  ]),
  unit('वचन और क्रिया', ['संस्कृत में एकवचन, द्विवचन और बहुवचन होते हैं।', 'क्रिया का रूप वचन के अनुसार बदलता है।'], [
    ['“बालकौ” कौन सा वचन है?', 'द्विवचन', 'एकवचन', 'बहुवचन', 'बालकौ दो बालकों को बताता है।'],
    ['“पठामि” का अर्थ क्या है?', 'मैं पढ़ता हूँ', 'वह पढ़ता है', 'वे पढ़ते हैं', 'पठामि उत्तम पुरुष एकवचन है।'],
    ['“फलानि” कौन सा वचन है?', 'बहुवचन', 'एकवचन', 'द्विवचन', 'फलानि अनेक फलों को बताता है।'],
  ]),
], middle);
register('Urdu', [
  unit('اسم اور فعل', ['اسم کسی شخص، جگہ، چیز یا خیال کا نام ہے۔', 'فعل کسی کام یا حالت کو ظاہر کرتا ہے۔'], [
    ['“علی پڑھتا ہے” میں فعل کون سا ہے؟', 'پڑھتا ہے', 'علی', 'میں', 'پڑھتا ہے کام کو ظاہر کرتا ہے۔'],
    ['کون سا لفظ اسم ہے؟', 'کتاب', 'آہستہ', 'جلد', 'کتاب ایک چیز کا نام ہے۔'],
    ['“وہ گھر گیا” میں ضمیر کون سی ہے؟', 'وہ', 'گھر', 'گیا', 'وہ اسم کی جگہ استعمال ہوا ہے۔'],
  ]),
  unit('زمانہ اور معنی', ['فعل کا زمانہ کام کا وقت بتاتا ہے۔', 'مترادف الفاظ کے معنی ملتے جلتے ہیں۔'], [
    ['کون سا جملہ ماضی میں ہے؟', 'وہ گیا۔', 'وہ جاتا ہے۔', 'وہ جائے گا۔', 'گیا ماضی کا فعل ہے۔'],
    ['“خوشی” کا مترادف کیا ہے؟', 'مسرت', 'غم', 'غصہ', 'مسرت خوشی کے قریب معنی رکھتا ہے۔'],
    ['“اندھیرا” کا متضاد کیا ہے؟', 'اجالا', 'رات', 'سایہ', 'اجالا اندھیرے کے برعکس ہے۔'],
  ]),
], middle);

// Additional language starters use familiar words and their English meanings.
const vocabulary = {
  Assamese: ['পানী', 'কিতাপ', 'সূৰ্য'],
  Tamil: ['தண்ணீர்', 'புத்தகம்', 'சூரியன்'],
  Telugu: ['నీరు', 'పుస్తకం', 'సూర్యుడు'],
  Marathi: ['पाणी', 'पुस्तक', 'सूर्य'],
  Gujarati: ['પાણી', 'પુસ્તક', 'સૂર્ય'],
  Punjabi: ['ਪਾਣੀ', 'ਕਿਤਾਬ', 'ਸੂਰਜ'],
  Malayalam: ['വെള്ളം', 'പുസ്തകം', 'സൂര്യൻ'],
  Kannada: ['ನೀರು', 'ಪುಸ್ತಕ', 'ಸೂರ್ಯ'],
  Odia: ['ପାଣି', 'ବହି', 'ସୂର୍ଯ୍ୟ'],
  French: ['eau', 'livre', 'soleil'],
  German: ['Wasser', 'Buch', 'Sonne'],
};
for (const [subject, words] of Object.entries(vocabulary)) {
  const meanings = ['water', 'book', 'sun'];
  register(subject, [unit('Everyday vocabulary', [
    words.map((word, index) => word + ' means ' + meanings[index] + '.').join(' '),
    'Say each word and recall its meaning before checking.',
  ], words.map((word, index) => [
    'What does “' + word + '” mean?', meanings[index],
    meanings[(index + 1) % 3], meanings[(index + 2) % 3],
    '“' + word + '” means ' + meanings[index] + '.',
  ]))]);
}
for (const [subject, from, to, title, notes, questions] of otherSubjects) {
  register(subject, [unit(title, notes, questions)], undefined, from, to);
}

export const CLASS_LEVELS = Array.from({ length: 8 }, (_, index) => 'Class ' + (index + 5));
export function subjectsFor(level) {
  const grade = Number(String(level).replace('Class ', '')) || 10;
  return Object.keys(entries).filter(subject => {
    const entry = entries[subject];
    return grade >= entry.from && grade <= entry.to;
  }).sort((a, b) => a.localeCompare(b));
}
export function lessonFor(profile) {
  const level = CLASS_LEVELS.includes(profile?.level) ? profile.level : 'Class 10';
  const subject = entries[profile?.subject] ? profile.subject : (profile?.subject || 'Mathematics');
  const grade = Number(level.slice(6));
  const entry = subjectsFor(level).includes(subject) ? entries[subject] : null;
  const custom = profile?.customLessons?.[level + '|' + subject];
  const data = entry?.units[entry.grades[grade - 5]] || custom;
  if (!data) return { level, subject, title: subject, topic: 'Add a starter topic', notes: [], questions: [] };
  const legacy = level === 'Class 10' && subject === 'Mathematics';
  const topics = ['Factoring and sign pairs', 'The zero product rule', 'Negative signs in factorisation'];
  const legacyIds = ['factor-signs', 'zero-product', 'negative-sum'];
  const questions = data.questions.map(([prompt, correct, wrongA, wrongB, explain], index) => {
    const options = [correct, wrongA, wrongB];
    if (!legacy || index === 0) options.push(...options.splice(0, legacy ? 1 : (index + 1) % 3));
    return {
      id: legacy ? legacyIds[index] : 'c' + grade + '-' + encodeURIComponent(subject.toLowerCase()) + '-' + index,
      topic: legacy ? topics[index] : data.title,
      prompt, options, answer: options.indexOf(correct), explain,
    };
  });
  return { level, subject, title: data.title, topic: legacy ? 'Factoring with care: signs and zero products' : data.title, notes: data.notes, questions };
}
