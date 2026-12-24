export type Lang = "en" | "roman" | "ur";

export const STRINGS: Record<Lang, Record<string, string>> = {
  en: {
    startChat: "Start Chat", skip: "Next / Skip", stop: "Stop searching", finding: "Finding someone…",
    typeMessage: "Type a message...", send: "Send", filters: "Filters", friends: "Friends",
    goPro: "Go Pro", signIn: "Sign In / Account", account: "Account", addFriend: "Add Friend",
    requestSent: "Request Sent", friendsDone: "Friends ✓", videoCall: "Video Call", endCall: "End Call",
    report: "Report", block: "Block", typing: "typing…", recording: "recording voice…",
    online: "online", offline: "offline", searchChat: "Search in chat", photo: "Photo",
    voice: "Voice note", document: "Document", location: "Location", mute: "Mute", unmute: "Unmute",
    clearChat: "Clear chat", exportChat: "Export chat", dataSaver: "Data saver",
    ageGateTitle: "VibeBridge is 18+", ageGateBody: "Enter your date of birth to continue. You must be 18 or older.",
    continue: "Continue", under18: "You must be 18 or older to use VibeBridge.",
    newMessages: "New messages", reply: "Reply", react: "React", edit: "Edit", delete: "Delete",
    star: "Star", pin: "Pin", copy: "Copy", forward: "Forward", edited: "edited",
    deletedMsg: "This message was deleted", today: "Today", yesterday: "Yesterday",
    matchControls: "Match controls & profile", hideControls: "Hide match controls",
    tapToView: "Tap to view photo", somewhere: "Somewhere", instantSession: "Instant Session",
    signedIn: "Signed In", adultNotice: "18+ only. By starting a chat you confirm you are 18 or older."
  },
  roman: {
    startChat: "Chat Shuru Karo", skip: "Agla / Skip", stop: "Talash Roko", finding: "Kisi ko dhoond rahe hain…",
    typeMessage: "Message likho...", send: "Bhejo", filters: "Filters", friends: "Dost",
    goPro: "Pro Lo", signIn: "Sign In / Account", account: "Account", addFriend: "Dost Banao",
    requestSent: "Request Bhej Di", friendsDone: "Dost ✓", videoCall: "Video Call", endCall: "Call Khatam",
    report: "Report", block: "Block", typing: "likh raha hai…", recording: "voice record ho rahi hai…",
    online: "online", offline: "offline", searchChat: "Chat mein dhoondo", photo: "Photo",
    voice: "Voice note", document: "Document", location: "Location", mute: "Mute", unmute: "Unmute",
    clearChat: "Chat Saaf Karo", exportChat: "Chat Export Karo", dataSaver: "Data Saver",
    ageGateTitle: "VibeBridge sirf 18+ hai", ageGateBody: "Aage barhne ke liye apni tareekh-e-paidaish likho. Umar 18 ya zyada honi chahiye.",
    continue: "Aage Barho", under18: "VibeBridge istemal karne ke liye umar 18 ya zyada honi chahiye.",
    newMessages: "Naye messages", reply: "Jawab", react: "React", edit: "Badlo", delete: "Mitao",
    star: "Star", pin: "Pin", copy: "Copy", forward: "Forward", edited: "badla gaya",
    deletedMsg: "Ye message mita diya gaya", today: "Aaj", yesterday: "Kal",
    matchControls: "Match controls aur profile", hideControls: "Controls chhupao",
    tapToView: "Photo dekhne ke liye tap karo", somewhere: "Kahin", instantSession: "Instant Session",
    signedIn: "Signed In", adultNotice: "Sirf 18+. Chat shuru karke aap tasdeeq karte hain ke umar 18 ya zyada hai."
  },
  ur: {
    startChat: "چیٹ شروع کریں", skip: "اگلا / چھوڑیں", stop: "تلاش روکیں", finding: "کسی کو تلاش کر رہے ہیں…",
    typeMessage: "پیغام لکھیں...", send: "بھیجیں", filters: "فلٹرز", friends: "دوست",
    goPro: "پرو لیں", signIn: "سائن ان / اکاؤنٹ", account: "اکاؤنٹ", addFriend: "دوست بنائیں",
    requestSent: "درخواست بھیج دی", friendsDone: "دوست ✓", videoCall: "ویڈیو کال", endCall: "کال ختم کریں",
    report: "رپورٹ", block: "بلاک", typing: "لکھ رہے ہیں…", recording: "آواز ریکارڈ ہو رہی ہے…",
    online: "آن لائن", offline: "آف لائن", searchChat: "چیٹ میں تلاش کریں", photo: "تصویر",
    voice: "صوتی پیغام", document: "دستاویز", location: "مقام", mute: "خاموش", unmute: "آواز آن",
    clearChat: "چیٹ صاف کریں", exportChat: "چیٹ برآمد کریں", dataSaver: "ڈیٹا سیور",
    ageGateTitle: "VibeBridge صرف 18+ ہے", ageGateBody: "جاری رکھنے کے لیے تاریخ پیدائش درج کریں۔ عمر 18 یا زیادہ ہونی چاہیے۔",
    continue: "جاری رکھیں", under18: "VibeBridge استعمال کرنے کے لیے عمر 18 یا زیادہ ہونی چاہیے۔",
    newMessages: "نئے پیغامات", reply: "جواب", react: "ردعمل", edit: "ترمیم", delete: "حذف",
    star: "ستارہ", pin: "پن", copy: "کاپی", forward: "آگے بھیجیں", edited: "ترمیم شدہ",
    deletedMsg: "یہ پیغام حذف کر دیا گیا", today: "آج", yesterday: "کل",
    matchControls: "میچ کنٹرولز اور پروفائل", hideControls: "کنٹرولز چھپائیں",
    tapToView: "تصویر دیکھنے کے لیے تھپتھپائیں", somewhere: "کہیں", instantSession: "فوری سیشن",
    signedIn: "سائن ان", adultNotice: "صرف 18+۔ چیٹ شروع کر کے آپ تصدیق کرتے ہیں کہ آپ کی عمر 18 یا زیادہ ہے۔"
  }
};

export const PK_CITIES = [
  "Karachi", "Lahore", "Islamabad", "Rawalpindi", "Faisalabad", "Multan", "Peshawar",
  "Quetta", "Hyderabad", "Gujranwala", "Sialkot", "Bahawalpur", "Sargodha", "Abbottabad",
  "Mardan", "Sukkur", "Larkana", "Sheikhupura", "Rahim Yar Khan", "Jhang", "Dera Ghazi Khan",
  "Gujrat", "Sahiwal", "Wah Cantonment", "Kasur", "Okara", "Chiniot", "Kamoke", "Mingora",
  "Mirpur Khas", "Nawabshah", "Kohat", "Khanewal", "Hafizabad", "Dera Ismail Khan", "Turbat",
  "Muzaffarabad", "Gilgit", "Skardu", "Gwadar", "Chitral", "Swat", "Murree", "Taxila"
];
