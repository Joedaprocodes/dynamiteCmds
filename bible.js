const path = require("path");

/**
 * Helper to properly format book names:
 * "1 samuel" -> "1 Samuel"
 * "john" -> "John"
 */
function formatBookName(words) {
  return words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

async function bibleLogic({ mek, sock, args }) {
  // FIXED: Changed 'msg.key' to 'mek.key'
  const from = mek.key.remoteJid;

  // 1. Minimum check: Version + Book + Reference
  if (args.length < 3) {
    return await sock.sendMessage(
      from,
      {
        text: "*Usage:* .bible [version] [book] [reference]\n*Example:* .bible kjv 1 Samuel 1:1-5\n*Example:* .bible niv John 3",
      },
      { quoted: mek }, 
    );
  }

  try {
    const version = args[0].toLowerCase();

    // 2. Identify the Reference (always the last argument)
    const referenceRaw = args[args.length - 1];

    // 3. Identify the Book (everything between version and reference)
    const bookParts = args.slice(1, -1);
    const book = formatBookName(bookParts);

    // 4. Load JSON safely
    const biblePath = path.resolve(
      __dirname,
      `../../storage/files/${version}.json`,
    );
    
    // Using require here is fine, but ensure the file exists or it will throw an error
    const bibleData = require(biblePath);
    const bookData = bibleData[book];

    if (!bookData) {
      return await sock.sendMessage(
        from,
        { text: `Book *${book}* not found.` },
        { quoted: mek }, // FIXED: Changed msg to mek
      );
    }

    let verseText = "";
    let chapter = "";
    let displayRef = "";

    // 5. Logic for Chapter:Verse or Range
    if (referenceRaw.includes(":")) {
      const [chap, ref] = referenceRaw.split(":");
      chapter = chap;

      if (!bookData[chapter]) throw new Error("Chapter not found");

      if (ref.includes("-")) {
        // Range logic
        const [start, end] = ref.split("-").map(Number);
        for (let i = start; i <= end; i++) {
          const vText = bookData[chapter][i];
          if (vText) verseText += `*${i}.* ${vText}\n\n`;
        }
        displayRef = `${chapter}:${start}-${end}`;
      } else {
        // Single Verse logic
        const singleV = bookData[chapter][ref];
        if (singleV) {
          verseText = singleV;
          displayRef = `${chapter}:${ref}`;
        }
      }
    } else {
      // Whole Chapter logic
      chapter = referenceRaw;
      const chapterObject = bookData[chapter];
      if (chapterObject) {
        verseText = Object.entries(chapterObject)
          .map(([num, content]) => `*${num}.* ${content}`)
          .join("\n\n");
        displayRef = `Chapter ${chapter}`;
      }
    }

    if (verseText) {
      await sock.sendMessage(
        from,
        {
          text: `📖 *${book} ${displayRef}* (${version.toUpperCase()})\n\n${verseText.trim()}`,
        },
        { quoted: mek }, // FIXED: Changed msg to mek
      );
    } else {
      await sock.sendMessage(
        from,
        { text: "Reference not found." },
        { quoted: mek }, // FIXED: Changed msg to mek
      );
    }
  } catch (error) {
    console.error(error);
    await sock.sendMessage(
      from,
      { text: "Error: Version file missing or invalid reference." },
      { quoted: mek }, // FIXED: Changed msg to mek
    );
  }
}

module.exports = {
  name: "bible",
  description: "Read the bible",
  usage: ".bible [version] [book] [reference]",
  run: async (ctx) => {
    await bibleLogic(ctx);
  },
};