/* comic.html — 20 Fun Short Stories, Daily Life Comics & Fascinating Facts for English Learners */
window.BT_TOEIC_COMIC_DATA = (function () {
  "use strict";

  const CATEGORIES = [
    { id: "daily", label: "Đời sống hằng ngày", color: "#0ea5e9" },
    { id: "funny", label: "Chuyện vui & Hài hước", color: "#f59e0b" },
    { id: "facts", label: "Sự thật thú vị (Fun Facts)", color: "#10b981" }
  ];

  const STORIES = [
    /* ===================== DAILY LIFE (7) ===================== */
    {
      id: "comic-01",
      category: "daily",
      title: "The \"Five More Minutes\" Trap",
      titleVi: "Cái bẫy \"Ngủ thêm 5 phút nữa\"",
      level: "A2",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #6366f1 0%, #3b82f6 100%)",
      panels: [
        {
          speaker: "Narrator",
          en: "At 7:00 AM, Alex's alarm went off like a fire truck. He opened one eye and tapped the snooze button.",
          vi: "Lúc 7 giờ sáng, chuông báo thức của Alex reo vang như xe cứu hỏa. Cậu hé một mắt rồi bấm nút báo lại."
        },
        {
          speaker: "Alex",
          en: "\"Just five more minutes,\" he whispered to his pillow. \"I totally have time.\"",
          vi: "\"Chỉ năm phút nữa thôi,\" cậu thì thầm với chiếc gối. \"Mình thừa thời gian mà.\""
        },
        {
          speaker: "Narrator",
          en: "He blinked once. When he opened his eyes again, the sunlight was blinding, and his phone said 7:52 AM.",
          vi: "Cậu chớp mắt đúng một cái. Khi mở mắt ra lần nữa, nắng đã chói chang, còn điện thoại báo 7:52 sáng."
        },
        {
          speaker: "Narrator",
          en: "Somehow, five minutes in bed had turned into fifty-two minutes in the real world. Alex broke his personal record by getting dressed in ninety seconds.",
          vi: "Bằng cách nào đó, năm phút trên giường đã biến thành năm mươi hai phút ngoài đời thực. Alex phá kỷ lục cá nhân khi thay đồ xong trong 90 giây."
        }
      ],
      vocab: [
        { word: "go off", meaning: "reo lên (chuông báo thức)" },
        { word: "snooze button", meaning: "nút báo lại trên báo thức" },
        { word: "blinding", meaning: "chói lòa (ánh sáng)" },
        { word: "personal record", meaning: "kỷ lục cá nhân" }
      ]
    },
    {
      id: "comic-02",
      category: "daily",
      title: "The Monday Coffee Disaster",
      titleVi: "Thảm họa cà phê sáng thứ Hai",
      level: "A2",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)",
      panels: [
        {
          speaker: "Narrator",
          en: "Mia was half-asleep on Monday morning. Before her first meeting, she desperately needed a strong cup of coffee.",
          vi: "Mia vẫn còn ngái ngủ vào sáng thứ Hai. Trước cuộc họp đầu tiên, cô cực kỳ cần một ly cà phê thật đậm."
        },
        {
          speaker: "Narrator",
          en: "She pressed the button on the office coffee machine, scrolled through her phone, and waited for the magic brown liquid.",
          vi: "Cô bấm nút máy pha cà phê văn phòng, lướt điện thoại và chờ đợi dòng nước nâu thần thánh chảy ra."
        },
        {
          speaker: "Coworker",
          en: "\"Uh, Mia?\" a coworker tapped her shoulder and pointed down. \"You forgot to put a mug under it.\"",
          vi: "\"Ờ, Mia ơi?\" một đồng nghiệp vỗ vai cô rồi chỉ xuống dưới. \"Bạn quên đặt cái cốc ở dưới rồi kìa.\""
        },
        {
          speaker: "Mia",
          en: "Mia stared at the puddle of espresso on the counter and sighed. \"Clearly, I needed coffee before making coffee.\"",
          vi: "Mia nhìn chằm chằm vào vũng espresso trên quầy rồi thở dài. \"Rõ ràng là mình cần uống cà phê trước khi đi pha cà phê.\""
        }
      ],
      vocab: [
        { word: "half-asleep", meaning: "vẫn còn ngái ngủ, nửa tỉnh nửa mê" },
        { word: "desperately", meaning: "cực kỳ, rất tha thiết" },
        { word: "puddle", meaning: "vũng nước nhỏ" },
        { word: "sigh", meaning: "thở dài" }
      ]
    },
    {
      id: "comic-03",
      category: "daily",
      title: "Cooking From a 60-Second Video",
      titleVi: "Nấu ăn theo video 60 giây",
      level: "A2",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #ef4444 0%, #f97316 100%)",
      panels: [
        {
          speaker: "Narrator",
          en: "Ben watched a 60-second cooking video online. The chef tossed some pasta, smiled at the camera, and made it look effortless.",
          vi: "Ben xem một video nấu ăn dài 60 giây trên mạng. Đầu bếp hất chảo mì Ý, mỉm cười trước ống kính và làm trông dễ như ăn kẹo."
        },
        {
          speaker: "Ben",
          en: "\"Easy!\" Ben said confidently. \"I'll make this for dinner tonight in fifteen minutes.\"",
          vi: "\"Dễ ợt!\" Ben tự tin nói. \"Tối nay mình sẽ làm món này trong 15 phút.\""
        },
        {
          speaker: "Narrator",
          en: "One hour later, the kitchen looked like a flour explosion. The sauce was strangely purple, and the smoke alarm was cheering him on.",
          vi: "Một tiếng sau, căn bếp trông như vừa có vụ nổ bột mì. Nước sốt chuyển màu tím kỳ lạ, còn chuông báo khói thì reo cổ vũ cậu."
        },
        {
          speaker: "Narrator",
          en: "Ben took one brave bite, quietly opened a food delivery app, and ordered pizza.",
          vi: "Ben dũng cảm ăn thử một miếng, lặng lẽ mở app giao đồ ăn và đặt pizza."
        }
      ],
      vocab: [
        { word: "effortless", meaning: "nhẹ nhàng, trông như không tốn sức" },
        { word: "explosion", meaning: "vụ nổ" },
        { word: "cheer someone on", meaning: "cổ vũ ai đó" },
        { word: "food delivery app", meaning: "ứng dụng giao đồ ăn" }
      ]
    },
    {
      id: "comic-04",
      category: "daily",
      title: "The Awkward Elevator Ride",
      titleVi: "Chuyến thang máy ngại ngùng",
      level: "A2",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)",
      panels: [
        {
          speaker: "Narrator",
          en: "Sam stepped into the office elevator on the first floor. A manager from another department walked in right behind him.",
          vi: "Sam bước vào thang máy công ty ở tầng một. Một quản lý phòng khác bước vào ngay sau cậu."
        },
        {
          speaker: "Manager",
          en: "\"Crazy weather today, huh?\" the manager asked cheerfully.",
          vi: "\"Thời tiết hôm nay lạ thật đấy nhỉ?\" vị quản lý vui vẻ bắt chuyện."
        },
        {
          speaker: "Sam",
          en: "Sam panicked and blurted out, \"Thanks, you too!\" before his brain could stop his mouth.",
          vi: "Sam luống cuống buột miệng nói: \"Cảm ơn anh, anh cũng vậy nhé!\" trước khi não kịp cản miệng lại."
        },
        {
          speaker: "Narrator",
          en: "The next twelve floors were the longest thirty seconds of Sam's life. From that day on, he decided taking the stairs was great cardio.",
          vi: "Mười hai tầng tiếp theo là 30 giây dài nhất cuộc đời Sam. Từ hôm đó, cậu quyết định đi thang bộ để tập cardio."
        }
      ],
      vocab: [
        { word: "awkward", meaning: "ngượng ngùng, khó xử" },
        { word: "blurt out", meaning: "buột miệng nói ra" },
        { word: "cheerfully", meaning: "một cách vui vẻ" },
        { word: "take the stairs", meaning: "đi thang bộ" }
      ]
    },
    {
      id: "comic-05",
      category: "daily",
      title: "Working From Home With a Cat",
      titleVi: "Làm việc tại nhà cùng một chú mèo",
      level: "B1",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)",
      panels: [
        {
          speaker: "Narrator",
          en: "Linh loved working remotely. No traffic, comfy slippers, and her fluffy cat Mochi sleeping peacefully beside her.",
          vi: "Linh rất thích làm việc từ xa. Không kẹt xe, đi dép bông êm ái, còn chú mèo Mochi lông xù thì ngủ ngoan bên cạnh."
        },
        {
          speaker: "Narrator",
          en: "Everything was peaceful until Linh joined an important video call with her director. Suddenly, Mochi woke up with a mission.",
          vi: "Mọi thứ đều yên bình cho đến khi Linh vào cuộc gọi video quan trọng với giám đốc. Bỗng nhiên Mochi tỉnh dậy với một sứ mệnh."
        },
        {
          speaker: "Narrator",
          en: "Mochi proudly walked straight across the keyboard, turned off Linh's mic, and sent \"jjjjjjj7777\" into the company chat.",
          vi: "Mochi hiên ngang đi thẳng ngang qua bàn phím, tắt mic của Linh và gửi ngay dòng \"jjjjjjj7777\" vào khung chat công ty."
        },
        {
          speaker: "Director",
          en: "Her director laughed and typed back, \"Please tell Mochi we appreciate the detailed feedback!\"",
          vi: "Sếp cô bật cười rồi nhắn lại: \"Nhờ bạn nói với Mochi là tụi mình rất cảm kích phần góp ý chi tiết này nhé!\""
        }
      ],
      vocab: [
        { word: "comfy", meaning: "thoải mái, êm ái (viết tắt của comfortable)" },
        { word: "fluffy", meaning: "mềm xù, bông xốp" },
        { word: "mission", meaning: "sứ mệnh, nhiệm vụ" },
        { word: "detailed feedback", meaning: "phản hồi chi tiết" }
      ]
    },
    {
      id: "comic-06",
      category: "daily",
      title: "Online Shopping: Expectation vs. Reality",
      titleVi: "Mua hàng online: Ảnh mạng vs. Thực tế",
      level: "A2",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%)",
      panels: [
        {
          speaker: "Narrator",
          en: "At 11:30 PM, Khoa spotted a super cheap camping chair online. The product photo looked huge, sturdy, and luxurious.",
          vi: "Lúc 11:30 đêm, Khoa thấy một chiếc ghế cắm trại siêu rẻ trên mạng. Ảnh sản phẩm trông to lớn, chắc chắn và xịn sò lắm."
        },
        {
          speaker: "Khoa",
          en: "\"Only three dollars? What a steal!\" he thought, clicking Buy Now without reading the measurements.",
          vi: "\"Chỉ có 3 đô thôi á? Quá hời!\" cậu nghĩ rồi bấm Mua Ngay mà chẳng thèm đọc kích thước."
        },
        {
          speaker: "Narrator",
          en: "Three days later, the delivery box arrived. It was the size of a sandwich.",
          vi: "Ba ngày sau, hộp hàng được giao tới. Nó to đúng bằng một chiếc bánh mì kẹp."
        },
        {
          speaker: "Narrator",
          en: "He had accidentally bought a miniature chair for dolls. At least his phone now has a very fancy stand on his desk.",
          vi: "Cậu đã vô tình mua nhầm chiếc ghế mini cho búp bê. Ít ra thì giờ điện thoại của cậu có một chiếc giá đỡ cực sang trên bàn."
        }
      ],
      vocab: [
        { word: "sturdy", meaning: "chắc chắn, cứng cáp" },
        { word: "what a steal", meaning: "quá hời, rẻ bất ngờ" },
        { word: "measurements", meaning: "kích thước, số đo" },
        { word: "miniature", meaning: "thu nhỏ, tý hon" }
      ]
    },
    {
      id: "comic-07",
      category: "daily",
      title: "New Year's Gym Motivation",
      titleVi: "Động lực tập gym đầu năm",
      level: "A2",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
      panels: [
        {
          speaker: "Narrator",
          en: "On January 2nd, David signed up for a twelve-month gym membership and bought brand-new running shoes.",
          vi: "Ngày 2 tháng 1, David đăng ký thẻ tập gym 12 tháng và mua hẳn một đôi giày chạy bộ mới tinh."
        },
        {
          speaker: "David",
          en: "\"New year, new me!\" he told his friends. \"I'm going to work out five days a week!\"",
          vi: "\"Năm mới, con người mới!\" cậu tuyên bố với bạn bè. \"Mình sẽ tập năm buổi một tuần!\""
        },
        {
          speaker: "Narrator",
          en: "Week one went great. Week two had a bit of rain. By week three, his running shoes were mostly used for walking to the fridge.",
          vi: "Tuần đầu rất suôn sẻ. Tuần hai trời hơi mưa một chút. Đến tuần ba, đôi giày chạy bộ chủ yếu dùng để đi bộ ra tủ lạnh."
        },
        {
          speaker: "Narrator",
          en: "In February, the gym sent him an email asking if he was still alive. David proudly replied, \"I'm resting my muscles!\"",
          vi: "Sang tháng Hai, phòng gym gửi email hỏi xem cậu còn sống không. David tự hào đáp: \"Mình đang cho cơ bắp nghỉ ngơi phục hồi!\""
        }
      ],
      vocab: [
        { word: "sign up for", meaning: "đăng ký tham gia" },
        { word: "brand-new", meaning: "mới tinh" },
        { word: "work out", meaning: "tập thể dục, tập gym" },
        { word: "muscles", meaning: "cơ bắp" }
      ]
    },

    /* ===================== FUNNY STORIES (7) ===================== */
    {
      id: "comic-08",
      category: "funny",
      title: "Ordering Burgers at the Library",
      titleVi: "Gọi hamburger trong thư viện",
      level: "A2",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
      panels: [
        {
          speaker: "Narrator",
          en: "A young man walked up to the front desk inside a super quiet library and smiled brightly.",
          vi: "Một chàng trai trẻ bước tới quầy lễ tân trong một thư viện cực kỳ yên tĩnh và mỉm cười rạng rỡ."
        },
        {
          speaker: "Man",
          en: "In a loud voice, he said, \"I'd like a double cheeseburger, large fries, and a chocolate milkshake, please!\"",
          vi: "Anh ta nói lớn giọng: \"Cho tôi một burger phô mai hai tầng, khoai tây chiên cỡ lớn và một ly sữa lắc sô-cô-la nhé!\""
        },
        {
          speaker: "Librarian",
          en: "The librarian stared at him in shock and snapped, \"Sir, you must be confused. This is a library!\"",
          vi: "Cô thủ thư nhìn anh ta sốc nặng rồi gắt lên: \"Thưa anh, anh nhầm chỗ rồi. Đây là thư viện đấy!\""
        },
        {
          speaker: "Man",
          en: "The man blushed, leaned in close, and whispered softly, \"Oh, sorry... I'd like a double cheeseburger, large fries, and a chocolate milkshake, please.\"",
          vi: "Chàng trai đỏ mặt, ghé sát lại rồi thì thầm thật nhỏ: \"Ồ, xin lỗi nhé... Cho tôi một burger phô mai hai tầng, khoai tây chiên cỡ lớn và một ly sữa lắc sô-cô-la nhé.\""
        }
      ],
      vocab: [
        { word: "librarian", meaning: "thủ thư" },
        { word: "snap", meaning: "nói gắt lên" },
        { word: "blush", meaning: "đỏ mặt vì ngượng" },
        { word: "whisper", meaning: "thì thầm" }
      ]
    },
    {
      id: "comic-09",
      category: "funny",
      title: "The World's Smartest Parrot",
      titleVi: "Chú vẹt thông minh nhất thế giới",
      level: "A2",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #10b981 0%, #14b8a6 100%)",
      panels: [
        {
          speaker: "Narrator",
          en: "A customer walked into a pet shop looking for a clever bird. The owner pointed at a colorful parrot on a swing.",
          vi: "Một vị khách bước vào tiệm thú cưng tìm mua một chú chim thông minh. Chủ tiệm chỉ vào một chú vẹt sặc sỡ trên xích đu."
        },
        {
          speaker: "Shop Owner",
          en: "\"This parrot is amazing!\" the owner bragged. \"Pull the string on his right leg and he speaks English. Pull the left string and he speaks French!\"",
          vi: "\"Con vẹt này đỉnh lắm!\" ông chủ khoe. \"Kéo sợi dây ở chân phải là nó nói tiếng Anh. Kéo dây bên trái là nó nói tiếng Pháp!\""
        },
        {
          speaker: "Customer",
          en: "The customer's eyes lit up. \"Wow! What happens if I pull both strings at the same time?\"",
          vi: "Mắt vị khách sáng rực lên. \"Ồ! Thế chuyện gì xảy ra nếu tôi kéo cả hai sợi dây cùng lúc?\""
        },
        {
          speaker: "Parrot",
          en: "Before the owner could answer, the parrot glared at the man and yelled, \"I fall off the swing, you genius!\"",
          vi: "Trước khi ông chủ kịp trả lời, con vẹt lườm vị khách rồi hét lên: \"Thì tôi ngã khỏi xích đu chứ sao nữa, đồ thiên tài!\""
        }
      ],
      vocab: [
        { word: "brag", meaning: "khoe khoang" },
        { word: "light up", meaning: "sáng rực lên (ánh mắt)" },
        { word: "glare at", meaning: "lườm, nhìn trừng trừng" },
        { word: "fall off", meaning: "ngã khỏi" }
      ]
    },
    {
      id: "comic-10",
      category: "funny",
      title: "The Lazy Employee's Secret",
      titleVi: "Bí mật của anh nhân viên lười",
      level: "B1",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
      panels: [
        {
          speaker: "Narrator",
          en: "Every afternoon at 3:00 PM, Kevin walked around the office carrying a thick stack of papers and looking deeply stressed.",
          vi: "Mỗi chiều lúc 3 giờ, Kevin lại đi vòng quanh văn phòng, tay ôm một xấp giấy dày cộp và tỏ vẻ cực kỳ căng thẳng."
        },
        {
          speaker: "Coworker",
          en: "A new intern admired him and asked, \"Kevin, you're always so busy! What giant project are you working on?\"",
          vi: "Một thực tập sinh mới ngưỡng mộ hỏi: \"Anh Kevin, lúc nào anh cũng bận rộn thế! Anh đang làm dự án lớn nào vậy?\""
        },
        {
          speaker: "Kevin",
          en: "Kevin checked that nobody was listening and grinned. \"Nothing. These are just blank sheets of paper.\"",
          vi: "Kevin ngó xem có ai nghe không rồi cười toe toét. \"Chẳng có gì đâu. Toàn giấy trắng thôi.\""
        },
        {
          speaker: "Kevin",
          en: "\"Rule number one of office survival,\" he winked. \"If you walk fast and look mildly annoyed, nobody will ever give you extra work!\"",
          vi: "\"Quy tắc số một để sinh tồn nơi công sở,\" anh nháy mắt. \"Nếu em đi thật nhanh và tỏ vẻ hơi bực bội, chẳng ai dám giao thêm việc cho em đâu!\""
        }
      ],
      vocab: [
        { word: "stack of papers", meaning: "xấp giấy" },
        { word: "admire", meaning: "ngưỡng mộ" },
        { word: "grin", meaning: "cười toe toét" },
        { word: "mildly annoyed", meaning: "hơi bực bội một chút" }
      ]
    },
    {
      id: "comic-11",
      category: "funny",
      title: "The Stubborn GPS",
      titleVi: "Chiếc GPS cứng đầu",
      level: "A2",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #3b82f6 0%, #0ea5e9 100%)",
      panels: [
        {
          speaker: "Narrator",
          en: "Tom was driving to a new restaurant using his phone's GPS. The voice sounded polite, calm, and completely confident.",
          vi: "Tom đang lái xe tới một nhà hàng mới bằng GPS trên điện thoại. Giọng chỉ đường nghe lịch sự, điềm tĩnh và đầy tự tin."
        },
        {
          speaker: "GPS",
          en: "\"In 100 meters, turn right,\" the GPS announced. Tom looked right and saw a huge lake with ducks swimming in it.",
          vi: "\"Trong 100 mét nữa, rẽ phải,\" GPS thông báo. Tom nhìn sang phải và thấy một cái hồ to đùng có mấy con vịt đang bơi."
        },
        {
          speaker: "Narrator",
          en: "Tom kept driving straight. Suddenly, the GPS voice sounded slightly offended: \"Recalculating... make a U-turn when possible.\"",
          vi: "Tom cứ thế lái thẳng. Bỗng giọng GPS nghe có vẻ hơi dỗi: \"Đang tính lại lộ trình... hãy quay đầu xe khi có thể.\""
        },
        {
          speaker: "Tom",
          en: "Tom laughed and talked back to his dashboard: \"Look, I'm hungry, not trying to buy a submarine!\"",
          vi: "Tom bật cười nói vọng lại vào màn hình: \"Này, tôi đang đói chứ không định mua tàu ngầm đâu nhé!\""
        }
      ],
      vocab: [
        { word: "stubborn", meaning: "cứng đầu, bướng bỉnh" },
        { word: "offended", meaning: "tự ái, phật lòng" },
        { word: "make a U-turn", meaning: "quay đầu xe" },
        { word: "submarine", meaning: "tàu ngầm" }
      ]
    },
    {
      id: "comic-12",
      category: "funny",
      title: "The Overly Literal Genie",
      titleVi: "Ông thần đèn hiểu theo nghĩa đen",
      level: "B1",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #ec4899 0%, #f43f5e 100%)",
      panels: [
        {
          speaker: "Narrator",
          en: "While cleaning his attic, Leo rubbed a dusty old lamp. In a puff of purple smoke, a giant genie appeared!",
          vi: "Khi dọn gác mái, Leo lau một chiếc đèn cũ bám bụi. Trong làn khói tím, một ông thần đèn khổng lồ hiện ra!"
        },
        {
          speaker: "Genie",
          en: "\"I will grant you one wish!\" the genie boomed. \"Choose your words very carefully.\"",
          vi: "\"Ta sẽ ban cho ngươi một điều ước!\" thần đèn vang giọng. \"Hãy chọn từ ngữ thật cẩn thận.\""
        },
        {
          speaker: "Leo",
          en: "Leo got excited and shouted, \"I want to be surrounded by dough!\" (meaning money).",
          vi: "Leo phấn khích hét lên: \"Tôi muốn được vây quanh bởi 'dough'!\" (tiếng lóng nghĩa là tiền, nhưng nghĩa đen là bột làm bánh)."
        },
        {
          speaker: "Narrator",
          en: "The genie snapped his fingers. Instantly, Leo was standing waist-deep in three hundred kilograms of sticky pizza dough.",
          vi: "Thần đèn búng tay một cái. Lập tức, Leo đứng ngập tới thắt lưng trong 300 ký bột bánh pizza dính nhẹp."
        }
      ],
      vocab: [
        { word: "attic", meaning: "gác mái" },
        { word: "grant a wish", meaning: "ban cho một điều ước" },
        { word: "literal", meaning: "theo đúng nghĩa đen" },
        { word: "dough", meaning: "bột nhào (tiếng lóng còn nghĩa là tiền)" }
      ]
    },
    {
      id: "comic-13",
      category: "funny",
      title: "The Too-Honest Job Interview",
      titleVi: "Buổi phỏng vấn quá thật thà",
      level: "B1",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #f97316 0%, #ef4444 100%)",
      panels: [
        {
          speaker: "Interviewer",
          en: "The HR manager leaned forward and asked the classic question: \"So, what would you say is your biggest weakness?\"",
          vi: "Quản lý nhân sự nghiêng người tới trước và hỏi câu kinh điển: \"Vậy bạn nghĩ điểm yếu lớn nhất của mình là gì?\""
        },
        {
          speaker: "Candidate",
          en: "The candidate looked serious and replied, \"Honesty.\"",
          vi: "Ứng viên tỏ vẻ nghiêm túc rồi đáp: \"Sự trung thực ạ.\""
        },
        {
          speaker: "Interviewer",
          en: "The interviewer smiled warmly. \"Oh, I don't think honesty is a weakness at all!\"",
          vi: "Người phỏng vấn mỉm cười ấm áp. \"Ồ, tôi chẳng thấy trung thực là điểm yếu chút nào cả!\""
        },
        {
          speaker: "Candidate",
          en: "The candidate shrugged and said, \"I honestly don't care what you think.\"",
          vi: "Ứng viên nhún vai rồi nói: \"Thật lòng thì tôi cũng chẳng quan tâm anh nghĩ gì đâu.\""
        }
      ],
      vocab: [
        { word: "candidate", meaning: "ứng viên" },
        { word: "weakness", meaning: "điểm yếu" },
        { word: "honesty", meaning: "sự trung thực" },
        { word: "shrug", meaning: "nhún vai" }
      ]
    },
    {
      id: "comic-14",
      category: "funny",
      title: "The Painter and the River",
      titleVi: "Chàng họa sĩ và dòng sông",
      level: "A2",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)",
      panels: [
        {
          speaker: "Narrator",
          en: "A young painter finished a giant picture of a river surrounded by green mountains. He was super proud of his masterpiece.",
          vi: "Một chàng họa sĩ trẻ vừa hoàn thành bức tranh lớn vẽ dòng sông giữa núi xanh. Anh cực kỳ tự hào về kiệt tác của mình."
        },
        {
          speaker: "Narrator",
          en: "He invited a neighborhood critic to inspect it. The critic squinted at the canvas for two long minutes.",
          vi: "Anh mời một nhà phê bình trong xóm tới xem. Ông ta nheo mắt nhìn bức tranh suốt hai phút dài."
        },
        {
          speaker: "Critic",
          en: "Finally, the critic shook his head. \"Terrible! This river looks completely dry. Nobody would believe that's real water.\"",
          vi: "Cuối cùng, ông ta lắc đầu. \"Tệ quá! Dòng sông này trông khô khốc. Chẳng ai tin đó là nước thật đâu.\""
        },
        {
          speaker: "Painter",
          en: "The furious painter grabbed his brush and yelled, \"Just wait! I'll paint some fish in there so they can die of thirst!\"",
          vi: "Chàng họa sĩ tức điên cầm cọ lên hét: \"Cứ đợi đấy! Tôi sẽ vẽ thêm mấy con cá vào đó cho chúng chết khát luôn!\""
        }
      ],
      vocab: [
        { word: "masterpiece", meaning: "kiệt tác" },
        { word: "squint", meaning: "nheo mắt nhìn kỹ" },
        { word: "furious", meaning: "tức giận điên lên" },
        { word: "die of thirst", meaning: "chết khát" }
      ]
    },

    /* ===================== FUN FACTS (6) ===================== */
    {
      id: "comic-15",
      category: "facts",
      title: "Bubble Wrap Was Invented as Wallpaper",
      titleVi: "Xốp nổ từng được phát minh để làm giấy dán tường",
      level: "B1",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #10b981 0%, #0ea5e9 100%)",
      panels: [
        {
          speaker: "Fun Fact",
          en: "Almost everyone loves popping bubble wrap. Surprisingly, it was never meant to protect packages!",
          vi: "Hầu như ai cũng thích bóp xốp nổ cho vui tay. Bất ngờ là nó vốn không hề được tạo ra để bọc hàng!"
        },
        {
          speaker: "History",
          en: "In 1957, two engineers sealed two plastic shower curtains together, trapping air bubbles inside. Their goal? Trendy 3D textured wallpaper!",
          vi: "Năm 1957, hai kỹ sư ép dính hai tấm rèm phòng tắm bằng nhựa lại với nhau, nhốt bong bóng khí bên trong. Mục tiêu của họ? Giấy dán tường 3D thời thượng!"
        },
        {
          speaker: "Plot Twist",
          en: "Unsurprisingly, nobody wanted plastic bubbles on their living room walls. The wallpaper idea was a total flop.",
          vi: "Không có gì ngạc nhiên, chẳng ai muốn dán bong bóng nhựa lên tường phòng khách cả. Ý tưởng giấy dán tường thất bại thảm hại."
        },
        {
          speaker: "Happy Ending",
          en: "Years later, IBM needed safe packaging for their new computers. The engineers pitched their bubble sheets, and a billion-dollar shipping staple was born!",
          vi: "Vài năm sau, IBM cần vật liệu chống sốc cho máy tính mới. Hai kỹ sư chào bán tấm xốp nổ, và một sản phẩm đóng gói tỷ đô ra đời!"
        }
      ],
      vocab: [
        { word: "bubble wrap", meaning: "màng xốp nổ bọc hàng" },
        { word: "textured", meaning: "có bề mặt nổi, có vân" },
        { word: "a total flop", meaning: "một thất bại hoàn toàn" },
        { word: "pitch", meaning: "chào hàng, thuyết trình ý tưởng" }
      ]
    },
    {
      id: "comic-16",
      category: "facts",
      title: "Antarctica Is the World's Largest Desert",
      titleVi: "Nam Cực thực ra là sa mạc lớn nhất thế giới",
      level: "B1",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)",
      panels: [
        {
          speaker: "Fun Fact",
          en: "When you hear the word \"desert,\" you probably picture hot golden sand, camels, and the Sahara.",
          vi: "Khi nghe tới từ \"sa mạc\", bạn có thể sẽ nghĩ ngay đến cát vàng nóng bỏng, lạc đà và sa mạc Sahara."
        },
        {
          speaker: "Science",
          en: "Actually, scientists don't define a desert by temperature. A desert is simply any place that gets very little rain or snow.",
          vi: "Thực ra, các nhà khoa học không định nghĩa sa mạc dựa vào nhiệt độ. Sa mạc đơn giản là nơi có lượng mưa hoặc tuyết rơi cực kỳ ít."
        },
        {
          speaker: "Surprise",
          en: "Parts of Antarctica haven't seen a single drop of rain in nearly two million years! Most of its thick ice simply piled up over ancient ages.",
          vi: "Một số vùng ở Nam Cực chưa hề có một giọt mưa nào suốt gần hai triệu năm! Phần lớn lớp băng dày chỉ tích tụ từ thời cổ đại."
        },
        {
          speaker: "Takeaway",
          en: "Covering 14 million square kilometers, frozen Antarctica is officially the biggest — and coldest — desert on planet Earth.",
          vi: "Với diện tích 14 triệu km vuông, Nam Cực băng giá chính thức là sa mạc lớn nhất — và lạnh nhất — trên Trái Đất."
        }
      ],
      vocab: [
        { word: "define", meaning: "định nghĩa" },
        { word: "pile up", meaning: "chất đống, tích tụ dần" },
        { word: "ancient", meaning: "cổ đại, xa xưa" },
        { word: "officially", meaning: "một cách chính thức" }
      ]
    },
    {
      id: "comic-17",
      category: "facts",
      title: "The \"Wood Wide Web\" Under Forests",
      titleVi: "Cây cối biết \"nói chuyện\" qua mạng ngầm",
      level: "B1",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #22c55e 0%, #10b981 100%)",
      panels: [
        {
          speaker: "Fun Fact",
          en: "Walk through a quiet forest and the trees look like silent, separate individuals. Underground, however, it's a busy social network!",
          vi: "Đi dạo trong khu rừng yên tĩnh, cây cối trông như những cá thể lặng lẽ tách biệt. Nhưng dưới lòng đất lại là cả một mạng xã hội nhộn nhịp!"
        },
        {
          speaker: "Science",
          en: "Tree roots connect through microscopic threads of fungi, forming an underground internet that scientists nickname the \"Wood Wide Web.\"",
          vi: "Rễ cây kết nối với nhau qua các sợi nấm siêu nhỏ, tạo thành một mạng internet dưới lòng đất mà giới khoa học gọi vui là \"Wood Wide Web\"."
        },
        {
          speaker: "Teamwork",
          en: "Older \"mother trees\" actually pump extra sugar and nutrients through this network to help tiny shaded seedlings survive.",
          vi: "Những \"cây mẹ\" già hơn thực sự bơm thêm đường và dưỡng chất qua mạng lưới này để giúp các cây con thiếu nắng sống sót."
        },
        {
          speaker: "Alert System",
          en: "Even cooler: when insects attack one tree, it sends chemical warning signals so neighboring trees can raise their defenses in time!",
          vi: "Ngầu hơn nữa: khi côn trùng tấn công một cây, nó gửi tín hiệu hóa học cảnh báo để các cây hàng xóm kịp bật chế độ phòng vệ!"
        }
      ],
      vocab: [
        { word: "microscopic", meaning: "siêu nhỏ, chỉ thấy qua kính hiển vi" },
        { word: "nutrients", meaning: "chất dinh dưỡng" },
        { word: "seedling", meaning: "cây non, cây mầm" },
        { word: "warning signal", meaning: "tín hiệu cảnh báo" }
      ]
    },
    {
      id: "comic-18",
      category: "facts",
      title: "Cleopatra and the Moon Landing",
      titleVi: "Cleopatra sống gần thời lên Mặt Trăng hơn Kim Tự Tháp",
      level: "B1",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #f59e0b 0%, #8b5cf6 100%)",
      panels: [
        {
          speaker: "Fun Fact",
          en: "History timelines can play wild tricks on our brains. Here's one that sounds completely fake — yet is 100% true.",
          vi: "Các mốc thời gian lịch sử có thể đánh lừa não bộ cực mạnh. Đây là một sự thật nghe như bịa — nhưng lại đúng 100%."
        },
        {
          speaker: "Timeline",
          en: "The Great Pyramid of Giza was built around 2560 BCE. Queen Cleopatra didn't live until around 30 BCE — roughly 2,500 years later!",
          vi: "Đại Kim Tự Tháp Giza được xây khoảng năm 2560 TCN. Nữ hoàng Cleopatra sống vào khoảng năm 30 TCN — tức là tận 2.500 năm sau đó!"
        },
        {
          speaker: "Mind Blown",
          en: "Meanwhile, Neil Armstrong walked on the Moon in 1969 — only about 2,000 years after Cleopatra's lifetime.",
          vi: "Trong khi đó, Neil Armstrong đặt chân lên Mặt Trăng năm 1969 — chỉ khoảng 2.000 năm sau thời của Cleopatra."
        },
        {
          speaker: "Takeaway",
          en: "That means to Cleopatra, the Great Pyramid was already an ancient tourist attraction — even older than she is to us today!",
          vi: "Điều đó có nghĩa với Cleopatra, Kim Tự Tháp đã là di tích cổ đại rồi — thậm chí còn cổ hơn cả khoảng cách từ bà đến chúng ta ngày nay!"
        }
      ],
      vocab: [
        { word: "play tricks on", meaning: "đánh lừa (trí não, thị giác)" },
        { word: "roughly", meaning: "xấp xỉ, khoảng chừng" },
        { word: "meanwhile", meaning: "trong khi đó" },
        { word: "tourist attraction", meaning: "điểm tham quan du lịch" }
      ]
    },
    {
      id: "comic-19",
      category: "facts",
      title: "Your Keyboard vs. a Toilet Seat",
      titleVi: "Bàn phím của bạn bẩn hơn cả bồn cầu!",
      level: "B1",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #ef4444 0%, #ec4899 100%)",
      panels: [
        {
          speaker: "Fun Fact",
          en: "Before you eat lunch right over your laptop today, you might want to hear this slightly gross fact.",
          vi: "Trước khi bạn vừa ăn trưa vừa gõ laptop hôm nay, có lẽ bạn nên nghe sự thật hơi \"rợn người\" này."
        },
        {
          speaker: "Research",
          en: "Multiple hygiene studies have found that the average office keyboard carries more bacteria per square inch than a typical toilet seat.",
          vi: "Nhiều nghiên cứu vệ sinh phát hiện bàn phím văn phòng trung bình chứa nhiều vi khuẩn trên mỗi inch vuông hơn cả bệ bồn cầu thông thường."
        },
        {
          speaker: "Why?",
          en: "Why? Because toilets are scrubbed with strong disinfectants every day, while keyboards collect warm skin oils, dust, and sneaky snack crumbs for months.",
          vi: "Tại sao ư? Vì nhà vệ sinh được cọ rửa bằng chất khử trùng mạnh mỗi ngày, còn bàn phím tích tụ dầu da tay, bụi và vụn bánh suốt nhiều tháng."
        },
        {
          speaker: "Tip",
          en: "So once a week, flip your keyboard upside down, give it a gentle shake, and wipe it down. Your immune system will thank you!",
          vi: "Vậy nên mỗi tuần một lần, hãy úp ngược bàn phím xuống, lắc nhẹ rồi lau sạch nhé. Hệ miễn dịch của bạn sẽ cảm ơn bạn đấy!"
        }
      ],
      vocab: [
        { word: "slightly gross", meaning: "hơi ghê / hơi bẩn một chút" },
        { word: "hygiene", meaning: "vệ sinh" },
        { word: "disinfectant", meaning: "chất khử trùng" },
        { word: "crumbs", meaning: "vụn bánh, vụn thức ăn" }
      ]
    },
    {
      id: "comic-20",
      category: "facts",
      title: "Honey Never Spoils — Even After 3,000 Years",
      titleVi: "Mật ong không bao giờ hỏng — kể cả sau 3.000 năm",
      level: "B1",
      readTime: "1 phút",
      accent: "linear-gradient(135deg, #eab308 0%, #f59e0b 100%)",
      panels: [
        {
          speaker: "Fun Fact",
          en: "Almost every food in your kitchen eventually goes bad — except one golden superstar sitting quietly in your cupboard: pure honey.",
          vi: "Hầu như mọi thực phẩm trong bếp đều sẽ hỏng — trừ một ngôi sao màu vàng óng nằm im trong tủ: mật ong nguyên chất."
        },
        {
          speaker: "History",
          en: "Archaeologists exploring ancient Egyptian tombs actually discovered sealed jars of honey over 3,000 years old — and it was still completely edible!",
          vi: "Các nhà khảo cổ khám phá lăng mộ Ai Cập cổ đại từng tìm thấy những hũ mật ong đậy kín hơn 3.000 năm tuổi — và nó vẫn hoàn toàn ăn được!"
        },
        {
          speaker: "Science",
          en: "Honey has extremely low moisture and natural acidity, making it almost impossible for bacteria to survive or grow inside it.",
          vi: "Mật ong có độ ẩm cực thấp và tính axit tự nhiên, khiến vi khuẩn gần như không thể sống sót hay sinh sôi bên trong."
        },
        {
          speaker: "Tip",
          en: "If your jar of honey turns thick and sugary, don't throw it away! Just place the jar in warm water and it will turn smooth and golden again.",
          vi: "Nếu hũ mật ong nhà bạn bị đặc và kết tinh đường, đừng vứt đi nhé! Chỉ cần ngâm hũ trong nước ấm là nó lại sánh mịn vàng óng như mới."
        }
      ],
      vocab: [
        { word: "spoil / go bad", meaning: "bị hỏng, ôi thiu (thực phẩm)" },
        { word: "archaeologist", meaning: "nhà khảo cổ học" },
        { word: "edible", meaning: "có thể ăn được" },
        { word: "moisture", meaning: "độ ẩm" }
      ]
    }
  ];

  return {
    CATEGORIES,
    STORIES
  };
})();
