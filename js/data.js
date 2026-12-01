/* Course structure & "Từ vựng TOEIC" metadata (23 Lists) */
window.BT_TOEIC_DATA = {
  course: {
    id: 28,
    title: "Complete TOEIC",
    menuSections: [
      { id: "remote", label: "Lộ trình & Công việc (Remote IT)" },
      { id: "toeic", label: "Luyện thi Complete TOEIC" },
      { id: "toeic-combined", label: "TOEIC tổng hợp" }
    ],
    menus: [
      /* Remote IT & Practical Work English */
      { id: "daily-routine", section: "remote", title: "Lộ trình 60 - 120 phút / ngày", implemented: true },
      { id: "software-vocab", section: "remote", title: "Từ vựng Software (.NET & AWS)", implemented: true },
      { id: "phrasebook", section: "remote", title: "Mẫu câu sinh tồn Dev Remote", implemented: true },
      { id: "speaking-reflex", section: "remote", title: "Luyện phản xạ Speaking", implemented: true },
      { id: "podcast-vocab", section: "remote", title: "Nghe thụ động từ vựng (Podcast)", implemented: true },

      /* Complete TOEIC Exam Prep */
      { id: "vocab-toeic", section: "toeic", title: "Từ vựng TOEIC", implemented: true },
      { id: "grammar-toeic", section: "toeic", title: "Ngữ pháp TOEIC", implemented: true },
      { id: "part-1", section: "toeic", title: "Part 1: Photographs - Nghe tranh", implemented: true },
      { id: "part-2", section: "toeic", title: "Part 2: Question - Response - Hỏi - đáp", implemented: true },
      { id: "part-3", section: "toeic", title: "Part 3: Conversations - Nghe hiểu đối thoại", implemented: true },
      { id: "part-4", section: "toeic", title: "Part 4: Talks - Nghe hiểu bài nói", implemented: true },
      { id: "part-5", section: "toeic", title: "Part 5: Incomplete Sentences - Điền từ vào câu", implemented: true },
      { id: "part-6", section: "toeic", title: "Part 6: Text Completion - Điền từ vào đoạn văn", implemented: true },
      { id: "part-7", section: "toeic", title: "Part 7: Reading Comprehension - Đọc hiểu văn bản", implemented: true },
      { id: "dictation-toeic", section: "toeic", title: "Luyện nghe chép chính tả TOEIC", implemented: true },
      { id: "review-flashcards", section: "toeic", title: "Ôn tập Flashcards", implemented: true },

      /* Combined TOEIC Vocabulary from User PDFs */
      { id: "toeic-tong-hop", section: "toeic-combined", title: "Từ vựng TOEIC tổng hợp (2 PDF)", implemented: true }
    ]
  },

  /* 6 standard activities inside each List 1..23 */
  activityTemplates: [
    { key: "flashcards", prefix: "Từ vựng:", label: "Flashcards", icon: "note" },
    { key: "quiz", prefix: "Luyện tập:", label: "Trắc nghiệm từ vựng", icon: "pencil" },
    { key: "matching", prefix: "Luyện tập:", label: "Tìm cặp", icon: "pencil" },
    { key: "listening", prefix: "Luyện tập:", label: "Nghe từ vựng", icon: "pencil" },
    { key: "translation", prefix: "Luyện tập:", label: "Dịch nghĩa / Điền từ", icon: "pencil" },
    { key: "dictation", prefix: "Luyện tập:", label: "Nghe chính tả", icon: "pencil" }
  ],

  /* Initial completed IDs (empty by default — 0/138) */
  defaultCompletedIds: [],

  /* Build all 23 Lists attached to the real extracted BT_TOEIC_VOCAB_DATA */
  buildVocabLists() {
    const vocabMap = window.BT_TOEIC_VOCAB_DATA || {};
    const lists = [];
    for (let i = 1; i <= 23; i++) {
      const vocabEntry = vocabMap[i] || { words: [], wordCount: 0 };
      lists.push({
        id: `list-${i}`,
        number: i,
        title: `List ${i}`,
        wordCount: vocabEntry.wordCount || (vocabEntry.words ? vocabEntry.words.length : 0),
        words: vocabEntry.words || [],
        activities: this.activityTemplates.map((tpl) => ({
          id: `list-${i}:${tpl.key}`,
          listNumber: i,
          listTitle: `List ${i}`,
          ...tpl
        }))
      });
    }
    return lists;
  }
};
