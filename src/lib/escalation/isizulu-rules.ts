import type { EscalationTrigger } from "./rules";

/**
 * The same rules as rules.ts, for messages in isiZulu. The translated message
 * goes through the English rules as well. These run first and need no model, so
 * a wrong translation cannot hide a refund or a complaint.
 *
 * isiZulu puts "I", "you" and the time inside the verb (ngi-, ni-, -ile), so
 * most patterns look for the middle of a word.
 */
export const isiZuluRules: { trigger: EscalationTrigger; patterns: RegExp[] }[] = [
  {
    trigger: "complaint",
    patterns: [
      /khalaz/, // complain
      /thukuthel/, // angry
      /\b(?:angi|asi)(?:sa)?(?:jabul|gcul|enelis|anelis|thokoz)/, // not happy, not satisfied
      /\bangiphathek\w* kahle/, // I was not treated well
      /\bngi(?:dinwe|diniwe|dumele|danile)|phox|khohlis/, // fed up, let down, cheated
      /\bni(?:ngi|yi|wu|li|ya)?(?:limaz|mosh|phul|onak|phuk)|klwebh|huzuk/, // you damaged or broke it, a scratch
      /\bisen(?:omsindo|enkinga|ephutha)|\bisavuza/, // still has a noise or problem, still leaks
      /\b(?:a|ka)[iy]?(?:ka|ya|wa|ku)?lung(?:i\b|ile|isiwe|iswanga)|\bakulungile/, // not right, not fixed
      /\b(?:emva|ngemuva) kokuba ni|\bselokhu\b/, // after you did it, ever since
      /\b(?:mubi|omubi|kubi|okubi|imbi|embi|kabi) (?:kakhulu|impela|neze)|\bumsebenzi (?:wenu )?(?:o?mubi)\b/, // very bad
      /\b\w*(?:qol(?:a|ile|iwe)|tshontsh\w*)\b/, // rip off, steal
      /\bummeli|\b(?:aba|no?m)meli\b/, // lawyer
      /\b(?:se)?ngisalind|\bsengilind|\bngilind\w*, akekho|\bakekho o/, // still waiting, nobody who came or answered
    ],
  },
  {
    trigger: "money",
    patterns: [
      /buyis\w* .{0,20}\bimali|\bimali .{0,20}\w*(?:buye|buyis|buyel)|buyiselw/, // give my money back
      /\bimali yami\b/, // my money
      /saphulel|ephulel|hlisel|ehlis\w* .{0,20}\b(?:intengo|inani|imali)/, // discount, bring the price down
      /(?:ngenz|\bninga\w*enz)\w* .{0,20}\br ?\d|\b(?:iya|ku|i)?biza kakhulu|\b(?:iya|ku)?dula\b/, // do it for R..., too expensive
      /khansel|\bcancel|hoxis/, // cancel
      /(?:shintsh|guqul)\w* .{0,14}\b(?:usuku|isikhathi|idethi|ukubhuk\w*|i-?booking|i-?appointment)|hlehlis/, // change or postpone a day
      /\bangi[sz]?\w{0,4}(?:kwazi|khoni) uku(?:za|fika)\b|\bangisezi\b|\bngeke ngi(?:sa|kwazi )?(?:ze|fik|uku)/, // I can't come any more
      /kancane kancane|tolimende|khokh\w* .{0,20}\b(?:kamuva|ngenyanga ezayo|ekupheleni kwenyanga|i?month ?end)|\bngizokhokha\b/, // pay bit by bit, or later
      /khokh\w* .{0,10}kabili|\bkabili .{0,15}khokh|\bimali engaphezulu/, // paid or charged twice, or too much
      /\b(?:se)?ngikhokhile/, // I already paid
      /\b(?:inkokhelo|imali|i-?eft|i-?card|ikhadi)\b.{0,25}\b(?:(?:ay|al)i(?:sebenz|ngen|phum|dlul|kho)|\w*enqab)/, // a payment that does not go through
    ],
  },
  {
    trigger: "person",
    patterns: [
      /(?:khulum|xox)\w* (?:no|na|ne)\w*(?:muntu|phathi|nikazi|thimba|sebenzi|menenja|manager|owner)/, // speak to someone
      /^\W*(?:umuntu|umphathi)(?: ngiyacela)?\W*$/, // what our WhatsApp welcome tells people to type
      /\bngi(?:cela|funa|dinga) (?:umuntu|umphathi|umnikazi)/, // I want the manager
      /\b(?:ni|u)?ngishayel\w* (?:u?cingo|ifoni)|\b(?:ni|u)?ngi(?:fonel|thint)/, // call me
    ],
  },
  {
    trigger: "lost_item",
    patterns: [
      /\bngi\w{0,3}shiy(?:e|ile)\b(?! (?:i-?)?(?:moto|bakkie)\b)/, // I left something, but not the car itself
      /\bngi(?:khohl(?:we|iwe|elwe)|libele) (?!uku|ngas|isikhathi|usuku)/, // I forgot something, but not a time
      /\bngi\w{0,3}lahl(?:e|ekelwe)\b.{0,40}\b(?:kini|kwenu|lapho|khona|emotweni|egalaji|esitolo|esaluni)\b/, // I lost something at your place
      /\b(?:i|u|si|li|ku|zi|a|ba|be)?(?:sa)?sele\b.{0,20}\b(?:kini|kwenu|lapho|khona|emotweni|egalaji|esitolo|esaluni)\b/, // it was left at your place
      /\b\w*(?:bhekele|fune?le|gcinele)\b.{0,25}\b(?:sami|yami|wami|lami|zami|bami)\b(?!.{0,5}\bimoto\b)/, // look for, or keep, my ...
      /\bni(?:sho|wu|si|yi|lu|zi)?thol(?:e|ile)\b.{0,30}\b(?:sami|yami|wami|lami|zami|bami|kwami)\b/, // did you find my
    ],
  },
];
