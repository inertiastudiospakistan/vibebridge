// English-only UI strings (international product). Kept as a table so a
// future locale can be added without touching component code.
export type Lang = "en";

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
  }
};

/** City suggestions for profile/filter inputs — major cities worldwide. */
export const WORLD_CITIES = [
  "London", "New York", "Los Angeles", "Chicago", "Toronto", "Vancouver", "Mexico City",
  "São Paulo", "Buenos Aires", "Santiago", "Lagos", "Accra", "Nairobi", "Cairo",
  "Johannesburg", "Casablanca", "Madrid", "Barcelona", "Lisbon", "Paris", "Berlin",
  "Munich", "Amsterdam", "Brussels", "Dublin", "Stockholm", "Oslo", "Copenhagen",
  "Helsinki", "Warsaw", "Prague", "Vienna", "Budapest", "Athens", "Rome", "Milan",
  "Istanbul", "Dubai", "Abu Dhabi", "Doha", "Riyadh", "Jeddah", "Mumbai", "Delhi",
  "Bangalore", "Chennai", "Hyderabad", "Kolkata", "Dhaka", "Colombo", "Kathmandu",
  "Bangkok", "Kuala Lumpur", "Singapore", "Jakarta", "Manila", "Ho Chi Minh City",
  "Hanoi", "Hong Kong", "Taipei", "Shanghai", "Beijing", "Seoul", "Tokyo", "Osaka",
  "Sydney", "Melbourne", "Brisbane", "Perth", "Auckland", "Wellington"
];
