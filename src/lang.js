// 3 zabanein: sd (Sindhi), en (English), hi (Hinglish).
import { S } from './sindhi';

export const LANGS = { sd: 'سنڌي', en: 'English', hi: 'Hinglish' };
const read = () => {
  try {
    const v = localStorage.getItem('tailor_register_lang');
    return LANGS[v] ? v : 'sd';
  } catch {
    return 'sd';
  }
};
export const lang = read();

export const setLang = (v) => {
  try {
    localStorage.setItem('tailor_register_lang', v);
  } catch {
    return;
  }
  window.location.reload();
};

// Asal (Hinglish) lafz -> [English, Sindhi]
const D = {
 'OK': ['OK', 'ٺيڪ آهي'],
 'Digital Tailor & Measurement Register': ['Digital Tailor & Measurement Register', 'درزي ۽ ماپ جو رجسٽر'],
 'Bank': ['Bank', 'بينڪ'],
 'Other': ['Other', 'ٻيو'],
 'Easypaisa': ['Easypaisa', 'ايزي پئسا'],
 'JazzCash': ['JazzCash', 'جاز ڪيش'],
 'Ye file sahi backup file nahi hai': ['This is not a valid backup file', 'هي صحيح بيڪ اپ فائل ناهي'],
 'Is file me customers ka data nahi mila': ['No customer data in this file', 'هن فائل ۾ گراهڪن جي ڊيٽا ناهي'],
 'Is file me koi customer nahi mila': ['No customer found in this file', 'هن فائل ۾ ڪو گراهڪ نه مليو'],
 'Google Drive chunein aur Save karein': ['Choose Google Drive and save', 'گوگل ڊرائيو چونڊي محفوظ ڪريو'],
 'Dukaan ka naam likhna zaroori hai.': ['Please enter the shop name.', 'دڪان جو نالو لکو.'],
 'Maalik ka naam likhna zaroori hai.': ['Please enter the owner name.', 'مالڪ جو نالو لکو.'],
 'Sahi mobile number likhein (kam az kam 10 ginti).': ['Enter a valid number (at least 10 digits).', 'صحيح موبائل نمبر لکو (گهٽ ۾ گهٽ 10 انگ).'],
 "Advance": ["Advance", "اڳواٽ"],
 "Delete payment": ["Delete payment", "پئسا ختم ڪريو"],
 "Edit payment": ["Edit", "تبديلي"],
 "Send sizes": ["Send sizes", "ماپ موڪليو"],
 "Change sizes": ["Change sizes", "ماپ بدلايو"],
 "Delete customer": ["Delete customer", "گراهڪ ختم ڪريو"],
 "+ Naya Customer Add Karein": ["+ Add new customer", "+ نئون گراهڪ شامل ڪريو"],
 "📥 Purane backup se data wapas laayein": ["📥 Restore old backup", "📥 پراڻي ڊيٽا واپس آڻيو"],
 "📤 Backup File Banayein (Drive me Save)": ["📤 Make backup file (save to Drive)", "📤 بيڪ اپ فائل ٺاهيو (ڊرائيو ۾)"],
 "Tip: har hafte ya bare order ke baad backup zaroor lein.": ["Tip: back up weekly and after big orders.", "صلاح: هر هفتي ۽ وڏي آرڊر کان پوءِ بيڪ اپ وٺو."],
 "📤 Device ID WhatsApp par bhejein": ["📤 Send Device ID on WhatsApp", "📤 ڊوائيس ID واٽس اپ تي موڪليو"],
 "Baad me": ["Later", "پوءِ"],
 "Rasid nahi ban saki": ["Receipt failed", "رسيد ٺهي نه سگهي"],
 "CSV nahi ban saki": ["File failed", "فائل ٺهي نه سگهي"],
 "Backup nahi ban saka": ["Backup failed", "بيڪ اپ ٺهي نه سگهيو"],
 "Data wapas aa gayi, neeche profile bharein.": ["Data restored. Fill the shop profile below.", "ڊيٽا واپس اچي وئي. هيٺ پروفائيل ڀريو."],
 "Mera Device ID": ["My Device ID", "منهنجي ڊوائيس ID"],
 "Maslan: Al-Madina Tailors": ["e.g. Al-Madina Tailors", "مثال: المدينه ٽيلرز"],
 "Maslan: Ustad Ali": ["e.g. Ustad Ali", "مثال: استاد علي"],
 "Maslan: Larkana": ["e.g. Larkana", "مثال: لاڙڪاڻو"],
 "Maslan: 4500": ["e.g. 4500", "مثال: 4500"],
 "Maslan: 200": ["e.g. 200", "مثال: 200"],
 "Maslan: 1000": ["e.g. 1000", "مثال: 1000"],
 "Maslan: 1500": ["e.g. 1500", "مثال: 1500"],
 "Maslan: Baaki raqam": ["e.g. balance", "مثال: باقي رقم"],
 "🏪 Dukaan Ka Profile": ["🏪 Shop profile", "🏪 دڪان جو پروفائيل"],
 "📥 Purana Backup Hai?": ["📥 Have an old backup?", "📥 پراڻو بيڪ اپ آهي؟"],
 "Save Karke Shuru Karein": ["Save and start", "محفوظ ڪري شروع ڪريو"],
 "Profile Save Karein": ["Save profile", "پروفائيل محفوظ ڪريو"],
 "✅ Profile save ho gaya.": ["✅ Profile saved.", "✅ پروفائيل محفوظ ٿي ويو."],
 "Customer Record Edit": ["Edit customer", "گراهڪ جي تبديلي"],
 "Naya Customer": ["New customer", "نئون گراهڪ"],
 "Data Backup": ["Data backup", "ڊيٽا بچايو"],
 "Profile aur Unlock": ["Profile and unlock", "پروفائيل ۽ تالو"],
 "Hisaab / Wasooli": ["Accounts", "حساب / وصولي"],
 "Monthly Report": ["Monthly report", "مهيني جي رپورٽ"],
 "🧪 Trial version": ["🧪 Trial version", "🧪 آزمائشي ورزن"],
 " • ab sirf dekh sakte hain aur backup le sakte hain": [" • view and backup only", " • هاڻي رڳو ڏسو ۽ بيڪ اپ وٺو"],
 " • ab naye customer add nahi ho sakte": [" • no new customers", " • نوان گراهڪ شامل نٿا ٿين"],
 "Abhi tak backup nahi liya": ["No backup yet", "اڃا بيڪ اپ نه ورتو ويو آهي"],
 "✅ Ready hai, wasooli baaki": ["✅ Ready, payment due", "✅ تيار آهي، پئسا باقي"],
 "⏰ Jaldi Tayyar Karein": ["⏰ Make these soon", "⏰ جلدي تيار ڪريو"],
 "Naam ya mobile number se search karein...": ["Search name or number...", "نالي يا نمبر سان ڳوليو..."],
 "No phone": ["No phone", "فون ناهي"],
 "Abhi koi payment nahi.": ["No payment yet.", "اڃا ڪو پئسو نه مليو."],
 "Payment / Hisaab": ["Payment", "حساب / ادائيگي"],
 "Net Total": ["Net total", "صافي رقم"],
 "Customer": ["Customer", "گراهڪ"],
 "Gross": ["Total", "ڪل"],
 "Status": ["Status", "حالت"],
 "📥 Excel / CSV": ["📥 Excel / CSV", "📥 ايڪسل فائل"],
 "🖨️ Print / PDF": ["🖨️ Print / PDF", "🖨️ پرنٽ / پي ڊي ايف"],
 "Backup:": ["Backup:", "بيڪ اپ:"],
 "Naye phone par:": ["On a new phone:", "نئين فون تي:"],
 "🔑 Trial / Unlock": ["🔑 Trial / Unlock", "🔑 آزمائش / تالو"],
 "✅ Full version unlock hai. Customers ki koi limit nahi.": ["✅ Full version. No limit.", "✅ پورو ورزن کليل آهي. ڪا حد ناهي."],
 "Status chunein": ["Choose status", "حالت چونڊيو"],
 "Status chunne ke liye tap karein": ["Tap to change status", "حالت بدلائڻ لاءِ دٻايو"],
 "Cancel": ["Cancel", "رد ڪريو"],
 "✏️ Payment edit karein": ["✏️ Edit payment", "✏️ ادائيگي بدلايو"],
 "Tabdeeli Save Karein": ["Save change", "تبديلي محفوظ ڪريو"],
 "Payment Save Karein": ["Save payment", "ادائيگي محفوظ ڪريو"],
 "🔒 Trial limit poori ho gayi": ["🔒 Trial limit reached", "🔒 آزمائشي حد پوري ٿي وئي"],
 " Ab aap purana data dekh sakte hain aur backup le sakte hain. Naye customer ya tabdeeli ke liye unlock code chahiye.": [" You can view and back up. A code is needed for changes.", " توهان ڊيٽا ڏسي ۽ بچائي سگهو ٿا. تبديلي لاءِ ڪوڊ گهرجي."],
 " Naya customer add karne ke liye unlock code chahiye.": [" A code is needed to add customers.", " نئون گراهڪ شامل ڪرڻ لاءِ ڪوڊ گهرجي."],
 "Raqam sahi likhein (0 se zyada).": ["Enter a valid amount.", "صحيح رقم لکو (0 کان وڌيڪ)."],
 "Abhi koi customer nahi hai.": ["No customers yet.", "اڃا ڪو گراهڪ ناهي."],
 "✅ Backup mukammal. Home par backup ki tareekh update ho gayi.": ["✅ Backup complete.", "✅ بيڪ اپ مڪمل ٿيو."],
 "Backup save nahi hua. Dobara try karein.": ["Backup not saved. Try again.", "بيڪ اپ محفوظ نه ٿيو. ٻيهر ڪوشش ڪريو."],
 "Restore nahi ho saka": ["Restore failed", "ڊيٽا واپس نه اچي سگهي"],
 "✅ Unlock ho gaya. Ab customers ki koi limit nahi.": ["✅ Unlocked.", "✅ تالو کلي ويو. هاڻي ڪا حد ناهي."],
 "Code sahi nahi hai. Device ID dobara bhej kar naya code mangwayein.": ["Wrong code. Send the Device ID again.", "ڪوڊ غلط آهي. ڊوائيس ID ٻيهر موڪلي نئون ڪوڊ گهرايو."],
 "⏳ Pending": ["⏳ Pending", "⏳ باقي"],
 "✅ Ready": ["✅ Ready", "✅ تيار"],
 "Paid ✓": ["Paid ✓", "مليل ✓"],
 "Unpaid": ["Unpaid", "نه مليل"],
 "Partial": ["Partial", "اڌ مليل"],
 "Poori raqam mil gayi": ["Fully paid", "پوري رقم ملي وئي"],
 "Pending": ["Pending", "باقي"],
 "Ready": ["Ready", "تيار"],
 "All": ["All", "سڀ"],
 "Cash": ["Cash", "روڪ"],
 "Late ({n} din)": ["Late ({n} days)", "دير ({n} ڏينهن)"],
 "Aaj": ["Today", "اڄ"],
 "Kal": ["Tomorrow", "سڀاڻي"],
 "{n} din baqi": ["{n} days left", "{n} ڏينهن باقي"],
 "chhoot": ["discount", "رعايت"],
 "{n} din se backup nahi liya": ["No backup for {n} days", "{n} ڏينهن کان بيڪ اپ نه ورتو"],
 "Last backup": ["Last backup", "آخري بيڪ اپ"],
 "suit": ["suit", "سوٽ"],
 "Suits": ["Suits", "سوٽ"],
 "neeche wala button dabayein, phir Google Drive chunein aur Save karein.": ["tap the button below, choose Google Drive and save.", "هيٺيون بٽڻ دٻايو، گوگل ڊرائيو چونڊيو ۽ محفوظ ڪريو."],
 "app install karein, \"Backup File se Restore\" dabayein aur Drive se wo file chunein. Saara data wapas aa jayega.": ["install the app, tap \"Restore from file\" and choose the Drive file.", "ايپ انسٽال ڪريو، \"ڊيٽا واپس آڻيو\" دٻايو ۽ ڊرائيو مان فائل چونڊيو. سڄي ڊيٽا واپس ايندي."],
 "Trial me {n} customers tak add kar sakte hain.": ["The trial allows {n} customers.", "آزمائش ۾ {n} گراهڪ شامل ڪري سگهجن ٿا."],
 "Is trial me {n} customers tak ki ijazat hai.": ["This trial allows {n} customers.", "هن آزمائش ۾ {n} گراهڪن جي اجازت آهي."],
 "Abhi": ["Now", "هاڻي"],
 "Kya backup file Google Drive ya phone me save ho gayi?": ["Was the backup file saved?", "ڇا بيڪ اپ فائل محفوظ ٿي وئي؟"],
 "{n} customers ka data wapas aa gaya.": ["Data of {n} customers restored.", "{n} گراهڪن جي ڊيٽا واپس اچي وئي."],
 "Baaki sirf {bal} hai, aap {amt} likh rahe hain. Phir bhi save karein?": ["Only {bal} is due but you entered {amt}. Save anyway?", "باقي رڳو {bal} آهي، توهان {amt} لکيو آهي. پوءِ به محفوظ ڪريون؟"],
 "⏰ Kal delivery hai": ["⏰ Delivery tomorrow", "⏰ سڀاڻي ڏيڻو آهي"],
 "🚨 Aaj delivery hai": ["🚨 Delivery today", "🚨 اڄ ڏيڻو آهي"],
 "Dukaan Ka Naam *": ["Shop name *", "دڪان جو نالو *"],
 "Maalik Ka Naam *": ["Owner name *", "مالڪ جو نالو *"],
 "Mobile Number *": ["Mobile number *", "موبائل نمبر *"],
 "Shehar / Address": ["City / Address", "شهر / پتو"],
 "Tagline (optional)": ["Tagline (optional)", "ٽيگ لائين (مرضي)"],
 "Data load ho raha hai...": ["Loading...", "ڊيٽا کلي رهي آهي..."],
 "Pehli baar setup": ["First-time setup", "پهريون ڀيرو سيٽ اپ"],
 "Ye naam aur number app ke upar aur customers ko bheji gayi naap par nazar aayenge.": ["This name and number appear in the app and on shared sizes.", "هي نالو ۽ نمبر ايپ ۽ موڪليل ماپ تي ڏيکاربا."],
 "Naye phone par ya dobara install ke baad, backup file chunein. Profile aur customers sab wapas aa jayenge.": ["New phone? Choose your backup file to get everything back.", "نئين فون تي بيڪ اپ فائل چونڊيو، سڄي ڊيٽا واپس ايندي."],
 "Backup File se Restore": ["Restore from file", "ڊيٽا واپس آڻيو"],
 "Abhi Backup Lein": ["Back up now", "هاڻي ڊيٽا بچايو"],
 "Is mahine koi customer add nahi hua.": ["No customers this month.", "هن مهيني ڪو گراهڪ ناهي."],
 "Drive se wo file chunein. Saara data wapas aa jayega.": ["Choose the file from Drive to restore.", "ڊرائيو مان فائل چونڊيو، ڊيٽا واپس ايندي."],
 "Unlock code ke liye neeche wala Device ID bhejein.": ["Send this Device ID to get your code.", "ڪوڊ لاءِ هيٺين ڊوائيس ID موڪليو."],
 "Unlock Code": ["Unlock code", "تالو کولڻ جو ڪوڊ"],
 "Unlock Karein": ["Unlock", "تالو کوليو"],
 "Raqam (Rs)": ["Amount (Rs)", "رقم (Rs)"],
 "Tareeqa (Method)": ["Paid by", "ادائيگي جو طريقو"],
 "Tareekh": ["Date", "تاريخ"],
 "Note (optional)": ["Note (optional)", "نوٽ (مرضي)"],
 "Customer ka naam likhna zaroori hai.": ["Please enter the name.", "گراهڪ جو نالو لکو."],
 "Pehle total raqam likhein, phir discount.": ["Enter the total first, then the discount.", "پهريان ڪل رقم لکو، پوءِ رعايت."],
 "Discount total raqam se zyada nahi ho sakta.": ["Discount cannot exceed the total.", "رعايت ڪل رقم کان وڌيڪ نٿي ٿي سگهي."],
 "Advance (discount ke baad wali raqam) se zyada nahi ho sakta.": ["Advance cannot exceed the net total.", "ايڊوانس صافي رقم کان وڌيڪ نٿو ٿي سگهي."],
 "Kya aap waqai is customer ka record delete karna chahte hain?": ["Delete this customer?", "هي گراهڪ ختم ڪريون؟"],
 "Ye payment delete karein?": ["Delete this payment?", "هي ادائيگي ختم ڪريون؟"],
 "Is customer ki abhi koi payment nahi hai.": ["No payment yet.", "اڃا ڪا ادائيگي ناهي."],
 "Is mahine ka koi customer nahi hai.": ["No customers this month.", "هن مهيني ڪو گراهڪ ناهي."],
 "Wapas laayein": ["Undo", "واپس آڻيو"],
 "Customer delete ho gaya": ["Customer deleted", "گراهڪ ختم ٿيو"],
 "Ye naap bohat bara lag raha hai. Phir bhi save karein?": ["A size looks too big. Save anyway?", "ڪو ماپ تمام وڏو آهي. پوءِ به محفوظ ڪريون؟"],
 "📋 Purana naap lagayein": ["📋 Use old sizes", "📋 پراڻو ماپ کڻو"],
 "Home": [
  "Home",
  "گهر"
 ],
 "Customers": [
  "Customers",
  "گراهڪ"
 ],
 "Add": [
  "Add",
  "نئون"
 ],
 "Hisaab": [
  "Accounts",
  "حساب"
 ],
 "Backup": [
  "Backup",
  "ڊيٽا بچايو"
 ],
 "Total Customers": [
  "Total Customers",
  "ڪل گراهڪ"
 ],
 "Pending Suits": [
  "Pending Suits",
  "باقي سوٽ"
 ],
 "Ready Suits": [
  "Ready Suits",
  "تيار سوٽ"
 ],
 "💰 Hisaab / Wasooli": [
  "💰 Accounts",
  "💰 حساب / وصولي"
 ],
 "Aaj wasool": [
  "Received today",
  "اڄ مليل"
 ],
 "Is mahine wasool": [
  "This month",
  "هن مهيني مليل"
 ],
 "Kul baaki": [
  "Total due",
  "ڪل باقي"
 ],
 "Sab se zyada baaki": [
  "Highest due",
  "سڀ کان وڌيڪ باقي"
 ],
 "📒 Poora Hisaab dekhein": [
  "📒 See all accounts",
  "📒 پورو حساب ڏسو"
 ],
 "Abhi koi customer record nahi hai.": [
  "No customers yet.",
  "اڃا ڪو گراهڪ ناهي."
 ],
 "Abhi koi customer record nahi mila.": [
  "No customer found.",
  "ڪو گراهڪ نه مليو."
 ],
 "Full Naap": [
  "Full size",
  "پورو ماپ"
 ],
 "Edit": [
  "Edit",
  "تبديلي"
 ],
 "Delete": [
  "Delete",
  "ختم ڪريو"
 ],
 "WhatsApp": [
  "WhatsApp",
  "واٽس اپ"
 ],
 "Share WhatsApp": [
  "Send on WhatsApp",
  "واٽس اپ تي موڪليو"
 ],
 "💰 Payment": [
  "💰 Payment",
  "💰 پئسا وٺو"
 ],
 "💰 Payment add karein": [
  "💰 Add payment",
  "💰 پئسا لکو"
 ],
 "🧾 Rasid": [
  "🧾 Receipt",
  "🧾 رسيد"
 ],
 "🔔 Yaad dehani": [
  "🔔 Reminder",
  "🔔 ياد ڏياريو"
 ],
 "Total": [
  "Total",
  "ڪل"
 ],
 "Chhoot": [
  "Discount",
  "رعايت"
 ],
 "Net": [
  "Net",
  "صافي"
 ],
 "Mila": [
  "Received",
  "مليل"
 ],
 "Baaki": [
  "Due",
  "باقي"
 ],
 "Total Received": [
  "Total received",
  "ڪل مليل"
 ],
 "Total Pending": [
  "Total due",
  "ڪل باقي"
 ],
 "Total Discount": [
  "Total discount",
  "ڪل رعايت"
 ],
 "Koi nahi.": [
  "None.",
  "ڪو ناهي."
 ],
 "Koi baaki raqam nahi.": [
  "Nothing due.",
  "ڪا باقي رقم ناهي."
 ],
 "Haal ki payments": [
  "Recent payments",
  "تازيون ادائگيون"
 ],
 "📊 Monthly Report": [
  "📊 Monthly report",
  "📊 مهيني جي رپورٽ"
 ],
 "💾 Data Ka Backup": [
  "💾 Data backup",
  "💾 ڊيٽا بچايو"
 ],
 "📥 Backup File se Restore": [
  "📥 Restore from file",
  "📥 ڊيٽا واپس آڻيو"
 ],
 "Aap ka Device ID": [
  "Your Device ID",
  "توهان جي ڊوائيس ID"
 ],
 "🔑 Unlock code daalein": [
  "🔑 Enter unlock code",
  "🔑 تالو کولڻ جو ڪوڊ وجهو"
 ],

  'Choose measurement type': ['Choose measurement type', 'ماپ جو قسم چونڊيو'],
  'Select adult or child to see suitable sizes.': ['Select adult or child to see suitable sizes.', 'مناسب ماپ ڏسڻ لاءِ وڏو يا ٻار چونڊيو.'],
  'Adult': ['Adult', 'وڏو'],
  'Child': ['Child', 'ٻار'],
  'For grown-ups': ['For grown-ups', 'وڏن لاءِ'],
  'For children': ['For children', 'ٻارن لاءِ'],
  'Choose one option to fill empty measurements.': ['Choose one option to fill empty measurements.', 'خالي ماپون ڀرڻ لاءِ هڪ اختيار چونڊيو.'],
  'Select': ['Select', 'چونڊيو'],
  'Adult height / Child age preset': ['Adult height / Child age preset', 'بالغ جو قد / ٻار جي عمر'],
  'Select height / age': ['Select height / age', 'قد / عمر چونڊيو'],
  'Adult height': ['Adult height', 'بالغ جو قد'],
  'Child age': ['Child age', 'ٻار جي عمر'],
  'Andaza, feete se check karein. Sirf khaali fields bharti hain; chest, wekar, patti aur pancha khud naap kar likhein.': ['Estimate only; check with a measuring tape. Only empty fields are filled; measure chest, width, placket and pancha yourself.', 'هي رڳو اندازو آهي؛ فٽي سان ماپ چيڪ ڪريو. رڳو خالي خانا ڀرندا؛ ڇاتي، ويڪر، پٽو ۽ پاچو پاڻ ماپيو.'],
  'Language': ['Language', 'ٻولي'],
  '💾 Backup': ['💾 Backup', '💾 بيڪ اپ'],
  'Phone par automatic backup save hota rahega. Google Drive ke liye yahan se copy bhejein.': ['An automatic backup is saved on this phone. Send a copy to Google Drive here.', 'فون ۾ پاڻمرادو بيڪ اپ محفوظ ٿيندو رهندو. گوگل ڊرائيو لاءِ هتان ڪاپي موڪليو.'],
  '📤 Google Drive Backup Bhejein': ['📤 Send backup to Google Drive', '📤 گوگل ڊرائيو تي بيڪ اپ موڪليو'],
  '📥 Backup File se Restore': ['📥 Restore from backup file', '📥 بيڪ اپ فائل مان بحال ڪريو'],
  '📥 Backup se Restore': ['📥 Restore backup', '📥 بيڪ اپ بحال ڪريو'],
  'Phone par automatic backup save hota hai. Purani backup file se data wapas lane ke liye file chunein.': ['An automatic backup is saved on this phone. Choose an older backup file to restore data.', 'فون ۾ پاڻمرادو بيڪ اپ محفوظ آهي. پراڻي بيڪ اپ فائل مان ڊيٽا واپس آڻڻ لاءِ فائل چونڊيو.'],
  'Naye customer ka total aur advance': ['New customer total and advance', 'نئين گراهڪ جي ڪل رقم ۽ ايڊوانس'],
  'Total amount': ['Total amount', 'ڪل رقم'],
  'Advance': ['Advance', 'ايڊوانس'],
  'Total Rs': ['Total Rs', 'ڪل روپيا'],
  'Advance Rs': ['Advance Rs', 'ايڊوانس روپيا'],
  'Hisaab Save Karein': ['Save account', 'حساب محفوظ ڪريو'],
  'Total sahi likhein; advance total se zyada nahi ho sakta.': ['Enter a valid total; advance cannot exceed the total.', 'صحيح ڪل رقم لکو؛ ايڊوانس ڪل رقم کان وڌيڪ نه ٿي سگهي.'],
  'Pehle se mila paisa aur advance total se zyada nahi ho sakta.': ['Previously received amount plus advance cannot exceed the total.', 'اڳ ۾ مليل رقم ۽ ايڊوانس ڪل رقم کان وڌيڪ نه ٿا ٿي سگهن.'],
  'Total sahi likhein; pehle se mila paisa aur advance total se zyada nahi ho sakta.': ['Enter a valid total; previous payments plus advance cannot exceed the total.', 'صحيح ڪل رقم لکو؛ اڳ ۾ مليل رقم ۽ ايڊوانس ڪل رقم کان وڌيڪ نه ٿا ٿي سگهن.'],
  'Backup file tayyar ho gayi.': ['Backup file is ready.', 'بيڪ اپ فائل تيار آهي.'],
  'years': ['years', 'سال'],
  'Andaza, feete se check karein': ['Estimate only, check with a measuring tape', 'هي اندازو آهي، ماپ واري فيتي سان چيڪ ڪريو'],
  'Sirf khaali fields andaze se bharti hain. Silai se pehle har naap check karein.': ['Only empty fields are filled with estimates. Check every measurement before stitching.', 'رڳو خالي خانا اندازي سان ڀرجن ٿا. سبڻ کان اڳ هر ماپ چيڪ ڪريو.'],
  'Khud naap likhein': ['Enter measurements manually', 'ماپ پاڻ لکو'],
  'Change Measurement Guide': ['Change Measurement Guide', 'ماپ جي گائيڊ بدلايو'],
  'Andaza, cutting se pehle feete se check karein': ['Estimate: check with a tape before cutting', 'هي اندازو آهي، ڪپڙو ڪٽڻ کان اڳ فيتي سان چيڪ ڪريو'],
  'Kunda / Bagal': ['Armhole', 'بغل (ڪنڍو)'],
  'Fit': ['Fit', 'فٽنگ'],
  'Slim': ['Slim', 'سلم'],
  'Regular': ['Regular', 'عام'],
  'Loose': ['Loose', 'لوز'],
};

const HI = { 'Choose measurement type': 'Naap ka type chunein', 'Select adult or child to see suitable sizes.': 'Barray ya bachay ka size dekhne ke liye chunein.', 'Adult': 'Baray', 'Child': 'Bachay', 'For grown-ups': 'Baray logon ke liye', 'For children': 'Bachon ke liye', 'Choose one option to fill empty measurements.': 'Khaali naap bharne ke liye ek option chunein.', 'Select': 'Chunein', 'Adult height / Child age preset': 'Adult height / Bachay ki age', 'Select height / age': 'Height / age chunein', 'Adult height': 'Adult height', 'Child age': 'Bachay ki age', 'Andaza, feete se check karein. Sirf khaali fields bharti hain; chest, wekar, patti aur pancha khud naap kar likhein.': 'Andaza hai, feete se check karein. Sirf khaali fields bharti hain; chest, wekar, patti aur pancha khud naap kar likhein.', 'Language': 'Zaban', '💾 Backup': '💾 Backup', 'Phone par automatic backup save hota rahega. Google Drive ke liye yahan se copy bhejein.': 'Phone par automatic backup rahega. Google Drive ke liye yahan se copy bhejein.', '📤 Google Drive Backup Bhejein': '📤 Google Drive backup bhejein', '📥 Backup File se Restore': '📥 Backup file se restore', '📥 Backup se Restore': '📥 Backup se restore', 'Phone par automatic backup save hota hai. Purani backup file se data wapas lane ke liye file chunein.': 'Phone par automatic backup hai. Purani file se data wapas lane ke liye file chunein.', 'Naye customer ka total aur advance': 'Naye customer ka total aur advance', 'Total amount': 'Total amount', 'Advance': 'Advance', 'Total Rs': 'Total Rs', 'Advance Rs': 'Advance Rs', 'Hisaab Save Karein': 'Hisaab save karein', 'Total sahi likhein; advance total se zyada nahi ho sakta.': 'Total sahi likhein; advance total se zyada nahi ho sakta.', 'Edit payment': 'Badlein', 'Send sizes': 'Naap bhejein', 'Change sizes': 'Naap badlein', 'Delete payment': 'Payment mitayein', 'Delete customer': 'Customer mitayein', 'years': 'saal', 'Change Measurement Guide': 'Naap ki guide badlein' };
export const tr = (s, vars = {}) => {
  const text = lang === 'hi' || !D[s] ? (lang === 'hi' && HI[s]) || s : D[s][lang === 'en' ? 0 : 1];
  return Object.entries(vars).reduce((out, [k, v]) => out.replace(`{${k}}`, v), text);
};

// Form ke labels: [English, Hinglish]
const labels = {
  kameez: ['Qameez', 'Qameez'],
  buttonType: ['Button type', 'Button ki qisam'],
  slipTitle: ['Measurement slip', 'Naap ki parchi'], name: ['Name', 'Naam'], phone: ['Mobile number', 'Mobile number'],
  date: ['Date', 'Tareekh'], deliveryDate: ['Delivery date', 'Dene ki tareekh'], suitCount: ['Suits', 'Kitne suit'],
  silai: ['Stitching', 'Silai'], status: ['Status', 'Haalat'], pendingLabel: ['Pending', 'Baaki'], readyLabel: ['Ready', 'Tayyar'],
  length: ['Length', 'Lambai'], sleeves: ['Sleeves', 'Baazu'], patti: ['Placket', 'Patti'], chest: ['Chest', 'Chhati'],
  wekar: ['Width (Vekar)', 'Vekar'], collar: ['Collar', 'Collar'], collarStyle: ['Collar type', 'Collar ki qisam'],
  plate: ['Pleat', 'Plate'], mundo: ['Mundo', 'Mundo'], mori: ['Mori', 'Mori'], cuff: ['Cuff', 'Cuff'],
  design: ['Design', 'Design'], kanto: ['Kanto', 'Kanto'], damanType: ['Daman', 'Daman'], pocket: ['Pocket', 'Pocket'],
  shalwar: ['Shalwar', 'Shalwar'], pancha: ['Pancha', 'Pancha'], shalwarType: ['Shalwar type', 'Shalwar ki qisam'],
  notes: ['Notes', 'Yaadashtein'], newCustomer: ['New customer', 'Naya customer'], editCustomer: ['Edit customer', 'Customer badlein'],
  account: ['Payment', 'Hisaab'], advance: ['Advance', 'Advance'], method: ['Paid by', 'Tareeqa'], save: ['SAVE', 'SAVE KAREIN'],
  gross: ['Total', 'Kul raqam'], discount: ['Discount', 'Chhoot'], netTotal: ['Net total', 'Net raqam'],
  receivedSoFar: ['Received', 'Mila'], pending: ['Due', 'Baaki'], paidNow: ['Paid now', 'Abhi mila'], receipt: ['Receipt', 'Rasid'],
  newTag: ['+ New tag', '+ Naya tag'], tagHint: ['', ''], notesPlaceholder: ['Other notes...', 'Koi aur baat...'],
  next: ['Next', 'Aage'], back: ['Back', 'Peeche'], more: ['More', 'Aur dekhein'], full: ['Full', 'Poori raqam'],
};
Object.assign(S, { next: 'اڳتي', back: 'پوئتي', more: 'وڌيڪ', full: 'پوري رقم', tagHint: '' });

if (lang !== 'sd') {
  const i = lang === 'en' ? 0 : 1;
  Object.entries(labels).forEach(([k, v]) => (S[k] = v[i]));
  S.collarTypes = { 'Ban Collar': 'Ban', 'Shirt Collar': 'Shirt', 'Gol Gala': 'Round', Sherwani: 'Sherwani' };
  S.damanTypes = { Gol: 'Gol', Chorus: 'Chorus' };
  S.pockets = { Front: 'Front', Side: 'Side', 'Front + Side': 'Front + Side', 'ٽي کيسا': '3', 'ٻه کيسا': '2', 'اندروني کيسو': 'Inside', 'موبائل کيسو': 'Mobile', 'پين کيسو': 'Pen' };
  S.shalwarTypes = { Normal: 'Normal', Wekri: 'Vekri', Sherwani: 'Sherwani' };
  S.buttonTypes = { 'ٽچ بٽڻ': 'Touch', 'ٻوڙي': 'Bori', 'ڪڙو': 'Kara', 'عام': lang === 'en' ? 'Normal' : 'Aam', 'نئون': lang === 'en' ? 'New' : 'Naya' };
  S.silaiTypes = { Double: 'Double', Single: 'Single' };
}
document.documentElement.dataset.lang = lang;
document.documentElement.dir = lang === 'sd' ? 'rtl' : 'ltr';
