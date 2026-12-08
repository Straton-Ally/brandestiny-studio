// Default client brief flows, adapted from the Brandestiny questionnaire documents.
// They are seeded into the database on first boot; after that the admin panel owns them.
// A flow that is deleted in the admin panel is never re-seeded.

const o = (...items) =>
  items.map((item) => (typeof item === "string" ? { label: item } : item));

const text = (id, label, extra = {}) => ({ id, type: "text", label, ...extra });
const long = (id, label, extra = {}) => ({ id, type: "textarea", label, ...extra });
const url = (id, label, extra = {}) => ({ id, type: "url", label, placeholder: "https://", ...extra });
const choice = (id, label, options, extra = {}) => ({ id, type: "choice", label, options: o(...options), ...extra });
const multi = (id, label, options, extra = {}) => ({ id, type: "multi", label, options: o(...options), ...extra });
const list = (id, label, columns, extra = {}) => ({ id, type: "list", label, columns, ...extra });
const info = (id, label, extra = {}) => ({ id, type: "info", label, ...extra });
const when = (field, value) => ({ field, op: "equals", value });

const YES_NO = ["Yes", "No"];
const YES_NO_UNSURE = ["Yes", "No", "Not sure"];

export const COLOR_OPTIONS = [
  { label: "Blue", color: "#2F6FED", hint: "Trust, calm, stability, intelligence, technology" },
  { label: "Red", color: "#E5383B", hint: "Energy, passion, urgency, boldness, strength" },
  { label: "Green", color: "#2BA84A", hint: "Growth, health, nature, renewal, balance" },
  { label: "Yellow", color: "#F7C948", hint: "Optimism, joy, imagination, warmth" },
  { label: "Orange", color: "#F78C1F", hint: "Enthusiasm, energy, friendliness, confidence" },
  { label: "Purple", color: "#7B4FD6", hint: "Luxury, wisdom, spirituality, imagination" },
  { label: "Pink", color: "#EC6FA8", hint: "Care, affection, charm, playfulness" },
  { label: "White", color: "#FFFFFF", hint: "Purity, simplicity, clarity, precision" },
  { label: "Black", color: "#111111", hint: "Power, elegance, sophistication, drama" },
  { label: "Brown", color: "#8B5A2B", hint: "Warmth, reliability, honesty, earthiness" },
  { label: "Gray", color: "#8E8E93", hint: "Professionalism, maturity, neutrality" },
  { label: "Gold", color: "#C9A227", hint: "Prestige, success, quality, confidence" },
  { label: "Turquoise", color: "#1FB5AD", hint: "Calm, creativity, clarity, healing" },
  { label: "Silver", color: "#C0C0C8", hint: "Modernity, high-tech, grace, organisation" },
];

const colors = (id, label, extra = {}) => ({ id, type: "colors", label, options: COLOR_OPTIONS, ...extra });

const audienceHelp =
  "Include demographics such as age, gender, education level, income and careers. Profile more than one type of customer if needed.";

export const SEED_FLOWS = [
  {
    id: "website",
    title: "Website Design & Development",
    tagline: "Goals, pages, features and the look and feel of your new site.",
    description:
      "Web design is a collaborative process. These questions help us understand your business, your visitors and what your new site needs to achieve, so we can plan it properly from day one.",
    category: "Development",
    icon: "globe",
    estimatedMinutes: 15,
    published: true,
    steps: [
      {
        id: "company",
        title: "Company details",
        description: "The essentials we need on file for your project.",
        fields: [
          text("address", "Business address", { width: "half" }),
          text("cityZip", "City, state / county, ZIP / postcode", { width: "half" }),
          text("domain", "Current website or desired domain(s)", { placeholder: "e.g. mybusiness.com" }),
          long("decisionMakers", "Are there other decision makers on this project?", {
            help: "Names and roles of anyone who will review or approve the work.",
          }),
        ],
      },
      {
        id: "about",
        title: "About your company",
        fields: [
          long("overview", "Give us a brief overview of the company. What do you do or produce?", { required: true }),
        ],
      },
      {
        id: "purpose",
        title: "Purpose of the site",
        description: "What should the website do for your business?",
        fields: [
          multi(
            "purpose",
            "Select everything that applies",
            [
              "Explain our products and services",
              "Bring in new clients",
              "Provide information on a certain subject",
              "Deliver news or a calendar of events",
              "Run a blog on specific topics or interests",
              "Sell products online",
              "Provide support for current clients",
            ],
            { required: true, allowOther: true },
          ),
          { id: "deadline", type: "date", label: "Do you have a deadline to get the site online?", width: "half" },
          long("deadlineReason", "If so, why that date?", { help: "A launch, event or campaign we should plan around." }),
        ],
      },
      {
        id: "visitors",
        title: "Your visitors",
        fields: [
          long("visitors", "Who will visit this site? Describe your potential clients.", {
            required: true,
            help: "Young, old, professionals, families, locations, demographics…",
          }),
          long("whyYou", "Why should visitors do business with you rather than a competitor?", {
            help: "What problem are you solving for them?",
          }),
          multi(
            "actions",
            "What should visitors do on your site?",
            [
              "Call you",
              "Fill out a contact form",
              "Request a quote",
              "Sign up for your mailing list",
              "Search for information",
              "Purchase products",
            ],
            { allowOther: true },
          ),
        ],
      },
      {
        id: "content",
        title: "Pages & content",
        fields: [
          list("pages", "Which pages or sections will you need?", ["Page", "Content notes"], {
            help: "Home and Contact are a good start. List every page you can think of. We'll refine it together.",
          }),
          choice("contentReady", "Is your written content and imagery ready for these pages?", [
            "Yes, all of it",
            "Some of it",
            "Not yet",
          ]),
          multi("contentHelp", "Will you need any of these services?", ["Copywriting", "Photography"], {
            showIf: { field: "contentReady", op: "notEquals", value: "Yes, all of it" },
          }),
          choice("cms", "Would you like to update the site yourself through a CMS?", [
            "Yes, happy to learn",
            "No, we'd prefer you handle updates",
            "Not sure yet",
          ]),
        ],
      },
      {
        id: "features",
        title: "Features",
        fields: [
          choice("redesign", "Is this a redesign of an existing site?", YES_NO),
          long("redesignNotes", "What's working and not working on your current site?", {
            showIf: when("redesign", "Yes"),
          }),
          multi("needs", "Will you need any of these?", ["E-commerce (sell products)", "Membership or user accounts"], {
            allowOther: true,
          }),
          long("extraFeatures", "Any additional features you'd like now, or might add in the future?", {
            help: "Please be as specific and detailed as possible.",
          }),
        ],
      },
      {
        id: "design",
        title: "Look & feel",
        fields: [
          long("feel", "People are visiting for the first time. How should they feel about your company?"),
          long("brandAssets", "Are there corporate colours, logos or fonts we should use?"),
          url("assetsLink", "Link to your brand files (optional)", {
            help: "A Google Drive, Dropbox or WeTransfer link to your logo and brand guidelines.",
          }),
          choice("needLogo", "If you don't have a logo yet, will you need one designed?", [
            "We already have a logo",
            "Yes, please design one",
            "Not sure",
          ]),
          long("lookFeel", "Is there a specific look and feel you have in mind?"),
        ],
      },
      {
        id: "inspiration",
        title: "Inspiration",
        description: "References help us understand your taste far faster than descriptions.",
        fields: [
          list("competitors", "Websites of your closest competitors", ["Website", "What you like or dislike"], {
            help: "Please include at least 3. What would you like to do differently or better?",
          }),
          list("likedSites", "Websites you like", ["Website", "What you like about it"], {
            help: "They don't need to be in your industry: look and feel, functionality, colours… at least 3 if you can.",
          }),
        ],
      },
      {
        id: "marketing",
        title: "Marketing the site",
        fields: [
          long("howFound", "How do people find out about your business right now?"),
          long("marketingPlan", "Have you thought about how you'll market the new site?"),
          choice("hasSocial", "Do you have social network accounts set up?", YES_NO),
          long("socialLinks", "Share the links. Should we link to them from your site?", {
            showIf: when("hasSocial", "Yes"),
          }),
          text("mailService", "Do you use a mail service? (Mailchimp, Constant Contact…)"),
          choice("newsletter", "Will you want to build a mailing list for newsletters and advertising?", YES_NO_UNSURE),
          choice("print", "Would you like printed materials too? (business cards, catalogue…)", YES_NO_UNSURE),
        ],
      },
      {
        id: "hosting",
        title: "Domain, hosting & upkeep",
        fields: [
          choice("ownDomain", "Do you already own a domain name?", YES_NO),
          text("domainWishlist", "Which domain name(s) would you like?", {
            showIf: when("ownDomain", "No"),
            placeholder: "e.g. mygreatsite.com",
          }),
          choice("hasHosting", "Do you already have a hosting account?", YES_NO_UNSURE),
          info("hostingAccess", "Please don't share passwords here. Once the project starts, we'll arrange secure access with you.", {
            showIf: when("hasHosting", "Yes"),
          }),
          long("updatingSections", "Will any sections need regular updating? Which ones?"),
          choice("selfUpdate", "Would you like to do most of the updating yourself?", YES_NO_UNSURE),
          choice("blogReady", "If you're planning a blog, do you already have posts written?", [
            "Yes",
            "No",
            "No blog planned",
          ]),
          long("futurePages", "Any features or pages you don't need now but may want in the future?"),
        ],
      },
    ],
  },
  {
    id: "mobile-app",
    title: "Mobile App",
    tagline: "Platforms, features, users and launch plans for your app.",
    description:
      "App design and development needs your involvement at every stage. Take your time: the more detail you share, the more accurately we can scope, design and build your app.",
    category: "Development",
    icon: "smartphone",
    estimatedMinutes: 15,
    published: true,
    steps: [
      {
        id: "basics",
        title: "The basics",
        fields: [
          choice("appKind", "Are you interested in a mobile app or a mobile website?", [
            "Mobile app",
            "Mobile website (responsive website)",
          ], { required: true }),
          choice("newOrExisting", "Should we design a new app or modify an existing one?", [
            "New app",
            "Modify our existing app",
          ], { showIf: when("appKind", "Mobile app") }),
          long("existingDetails", "Tell us about your existing app", {
            showIf: when("newOrExisting", "Modify our existing app"),
            help: "Store links, platforms, tech stack, what needs to change.",
          }),
          long("pastTeam", "Have you worked with a technology team before?", {
            help: "What did they do well, what could have been better, and were they easy to work with?",
          }),
        ],
      },
      {
        id: "purpose",
        title: "Purpose & goals",
        fields: [
          long("purpose", "What is the primary purpose of your app? How will it add value to your business?", {
            required: true,
          }),
          long("userGoals", "What should your users be able to achieve with the app?"),
        ],
      },
      {
        id: "devices",
        title: "Devices & layout",
        fields: [
          multi("devices", "Which devices should the app work on?", ["iPhone", "iPad", "Android phone", "Android tablet"], {
            required: true,
          }),
          choice("tabletLayout", "Do you want a separate layout for tablets and phones?", [
            "Yes",
            "No, it can run in compatibility mode",
            "Not sure",
          ]),
          choice("orientation", "Portrait, landscape or both?", ["Portrait", "Landscape", "Both"]),
          text("ownedDevices", "Which devices do you or your team personally own?"),
        ],
      },
      {
        id: "design",
        title: "Design direction",
        fields: [
          choice("designBy", "Would you like us to do all the design?", [
            "Yes, we want you to do the graphic work",
            "No, our designer will provide the designs",
          ]),
          long("styleOpinions", "Any opinions on colour, theme and style?"),
          choice("appIcon", "Do you have an app icon or logo already?", [
            "Yes, we have one",
            "No, please design one for us",
            "Not sure",
          ]),
          choice("hasDocs", "Do you have UI/UX layouts, prototypes or documentation?", YES_NO),
          url("docsLink", "Share a link to them", { showIf: when("hasDocs", "Yes") }),
        ],
      },
      {
        id: "references",
        title: "Screens & references",
        fields: [
          long("screens", "What screens are you envisioning in the app?"),
          list("similarApps", "Apps with similar features or functionality", ["App link", "What's similar"], {
            help: "Direct competitors or apps in a similar industry.",
          }),
          long("likedApps", "Which apps do you personally like, and why?"),
        ],
      },
      {
        id: "users",
        title: "Your users",
        fields: [
          choice("appType", "What type of app is it?", [
            { label: "Business to customer (B2C)" },
            { label: "Business to business (B2B)" },
            { label: "Business to enterprise (B2E)" },
          ]),
          multi("market", "What is your target market?", ["Corporate", "Education", "Government"], { allowOther: true }),
          multi("age", "What age is your target audience?", [
            "Under 30",
            "30–40 years",
            "40–50 years",
            "Over 50",
          ]),
          text("users3Months", "Roughly how many users do you expect in the first 3 months?", { width: "half" }),
          multi("promotion", "How do you plan to promote the app?", [
            "Advertise on your website",
            "Email campaigns",
            "SEO / SEM",
          ], { allowOther: true }),
        ],
      },
      {
        id: "features",
        title: "Features",
        fields: [
          long("primaryFeatures", "What are the primary features of the app?", { required: true }),
          long("secondaryFeatures", "What are the secondary or nice-to-have features?"),
          choice("mirrorWebsite", "If you have a website, should the app mirror its functionality?", [
            "Yes",
            "No",
            "We don't have a website",
          ]),
          choice("language", "Is the app multilingual or English only?", ["English only", "Multilingual"]),
          text("languages", "Which languages?", { showIf: when("language", "Multilingual") }),
          choice("auth", "Does the app require users to sign in?", [
            "Yes, users must sign in",
            "No, anybody can install and use it",
          ], { allowOther: true }),
        ],
      },
      {
        id: "integrations",
        title: "Device & social features",
        fields: [
          multi("deviceFeatures", "Which device features should the app use?", [
            "Camera",
            "GPS / location",
            "Maps",
            "File manager",
            "Photo gallery",
            "Push notifications",
            "Text messaging",
            "Web browser",
            "Phone calls",
            "QR / barcode scanning",
          ], { allowOther: true }),
          multi("socialFeatures", "Does the app need to integrate with social platforms?", [
            "Social sign-in (Google, Facebook, LinkedIn…)",
            "Social sharing",
            "None",
          ]),
        ],
      },
      {
        id: "content",
        title: "Business model & content",
        fields: [
          choice("pricing", "Is the app free or paid?", ["Free", "Paid"], { width: "half" }),
          choice("inAppPurchases", "Will it include in-app purchases?", YES_NO_UNSURE, { width: "half" }),
          choice("contentType", "Will the content be dynamic or static?", [
            { label: "Dynamic", hint: "Content changes over time" },
            { label: "Static", hint: "Content doesn't change" },
          ]),
          choice("contentSource", "Where will the dynamic content come from?", [
            "A web admin portal",
            "A third-party service (e.g. Google)",
          ], { showIf: when("contentType", "Dynamic"), allowOther: true }),
          choice("adminPortal", "Should we develop a web admin portal to update the app's content?", [
            "Yes, please",
            "We already have one",
            "Not needed",
          ]),
          choice("contentFrequency", "How often will you publish new content for users?", [
            "Daily",
            "Weekly",
            "Monthly",
            "Quarterly",
            "Ongoing",
            "Only once",
          ]),
        ],
      },
      {
        id: "technology",
        title: "Technology & platform",
        fields: [
          choice("codeType", "Native code, or can a cross-platform framework be used?", [
            "Native",
            { label: "Cross-platform", hint: "e.g. Flutter or React Native" },
            "Don't know / no preference",
          ]),
          multi("os", "Which operating systems should the app launch on?", ["iOS", "Android"], { allowOther: true }),
          long("backCompat", "Does the app need to support older OS versions? Which ones?"),
          choice("offline", "Should it work offline and sync when the connection is restored?", YES_NO),
          long("offlineScreens", "Which screens need to work offline?", { showIf: when("offline", "Yes") }),
          choice("secure", "Does information in the app need to be transferred securely?", YES_NO_UNSURE),
          long("reporting", "What kind of reporting would you like for the app?"),
        ],
      },
      {
        id: "launch",
        title: "Launch & support",
        fields: [
          choice("sameDate", "Publish on iOS and Android on the same date?", ["Yes", "No", "No preference"]),
          long("geo", "Should the app be limited to certain countries? If so, list them."),
          choice("maintenance", "Are you interested in a monthly maintenance plan to keep the app current?", YES_NO_UNSURE),
          text("supportHours", "Roughly how many support hours per month will you need?", {
            showIf: when("maintenance", "Yes"),
          }),
        ],
      },
    ],
  },
  {
    id: "logo",
    title: "Logo Design",
    tagline: "Your name, audience, style and colours for a logo that fits.",
    description:
      "Logo design and branding is a collaborative process. Your answers guide our first concepts, so the more you tell us, the closer we'll get on the first round.",
    category: "Design",
    icon: "pen-tool",
    estimatedMinutes: 8,
    published: true,
    steps: [
      {
        id: "name",
        title: "Your brand name",
        fields: [
          text("brandName", "Name appearing on the logo", { required: true }),
          text("tagline", "Tagline or slogan (optional)"),
        ],
      },
      {
        id: "company",
        title: "About your company",
        fields: [
          long("overview", "Give us a brief overview of the company. What do you do or produce?", { required: true }),
        ],
      },
      {
        id: "audience",
        title: "Target market",
        fields: [
          long("audience", "Who is your target audience or typical customer?", { required: true, help: audienceHelp }),
          text("region", "Target region", { placeholder: "City, state, country" }),
        ],
      },
      {
        id: "style",
        title: "Style & personality",
        fields: [
          multi("style", "What sort of style do you envision?", [
            "Professional",
            "Modern & clean",
            "Minimal",
            "Old world",
            "Cutting edge",
            "Vintage",
            "Sporty",
            "Futuristic",
            "High-end / luxury",
            "Playful",
          ], { allowOther: true }),
          text("adjectives", "Adjectives that describe what your logo should communicate", {
            placeholder: "e.g. strong, warm, welcoming, inventive",
          }),
          choice("logoType", "Which type of logo appeals to you most?", [
            { label: "Corporate / professional", hint: "Simple, bold marks that communicate strength" },
            { label: "Text only", hint: "A distinctive typographic treatment of your name" },
            { label: "Historical / seal", hint: "A classic, rich feel with real longevity" },
            { label: "Old world", hint: "Ornate, crafted and beautiful" },
            { label: "Whimsical", hint: "Illustrated, playful and highly unique" },
            { label: "Illustrative", hint: "Artistic detail balanced with simplicity" },
            { label: "Not sure", hint: "We'll recommend a direction" },
          ]),
        ],
      },
      {
        id: "ideas",
        title: "Ideas & symbols",
        fields: [
          choice("hasIdeas", "Do you have ideas for the logo, or are you open to ours?", [
            "I have ideas to share",
            "I'm open to your ideas",
          ]),
          long("ideas", "Tell us your ideas", { showIf: when("hasIdeas", "I have ideas to share") }),
          long("symbols", "Any images or symbols you associate with your product or company?", {
            help: "e.g. a favourite animal or object, like a lion, ship, mountain or tree.",
          }),
          list("inspiration", "Logos you like (optional)", ["Link", "What you like about it"]),
        ],
      },
      {
        id: "colors",
        title: "Colours",
        description: "Every colour carries its own associations. Pick the ones that feel right for your brand.",
        fields: [
          colors("colors", "Your colour preferences"),
          text("colorNotes", "Any specific shades, or colours to avoid?"),
        ],
      },
      {
        id: "timeline",
        title: "Timeline",
        fields: [
          { id: "deadline", type: "date", label: "Do you have a deadline?", width: "half" },
          long("deadlineReason", "If you have a specific deadline, tell us why", {
            help: "A launch, event or print run we should plan around.",
          }),
        ],
      },
    ],
  },
  {
    id: "brochure-flyer",
    title: "Brochure & Flyer Design",
    tagline: "Branding, audience and colours for your print and digital collateral.",
    description:
      "Brochure and flyer design is a collaborative process. Tell us about your company, who you're speaking to and the look you want, and we'll take it from there.",
    category: "Design",
    icon: "newspaper",
    estimatedMinutes: 6,
    published: true,
    steps: [
      {
        id: "brand",
        title: "Your brand",
        fields: [
          text("brandName", "Name appearing on the logo", { required: true }),
          text("tagline", "Any tagline or slogan associated with the logo?"),
          url("logoLink", "Link to your logo files", {
            help: "Share a Google Drive, Dropbox or WeTransfer link so we can use your logo in the design.",
          }),
        ],
      },
      {
        id: "project",
        title: "What we're designing",
        fields: [
          multi("pieces", "What do you need?", [
            "Brochure (bi-fold)",
            "Brochure (tri-fold)",
            "Flyer",
            "Leaflet",
            "Poster",
          ], { required: true, allowOther: true }),
          long("overview", "Tell us about your company. What do you do or produce?", { required: true }),
        ],
      },
      {
        id: "audience",
        title: "Target market",
        fields: [
          long("audience", "Who is your target audience or typical customer?", { required: true, help: audienceHelp }),
          text("region", "Target region", { placeholder: "City, state, country" }),
        ],
      },
      {
        id: "colors",
        title: "Colours",
        description: "Every colour carries its own associations. Pick the ones that feel right for your brand.",
        fields: [colors("colors", "Your colour preferences"), text("colorNotes", "Any specific shades, or colours to avoid?")],
      },
    ],
  },
  {
    id: "book-cover",
    title: "Book Cover Design",
    tagline: "Title, print specs and the cover style you have in mind.",
    description:
      "Give us the exact wording and specifications for your book and tell us the style you're drawn to. That's everything we need to design a cover that fits your genre and prints perfectly.",
    category: "Design",
    icon: "book-open",
    estimatedMinutes: 6,
    published: true,
    steps: [
      {
        id: "book",
        title: "Your book",
        fields: [
          text("bookTitle", "Exact book title", { required: true }),
          text("author", "Author name, as it should appear", { required: true }),
          text("tagline", "Slogan or tagline (optional)"),
          long("description", "Describe your book and its genre", { required: true }),
        ],
      },
      {
        id: "specs",
        title: "Print specifications",
        description: "If you're not sure yet, skip what you don't know. We'll help you decide.",
        fields: [
          choice("binding", "Binding type", ["Paperback", "Hardcover", "Not sure"], { width: "half" }),
          choice("interior", "Interior type", ["Black & white", "Premium colour"], { width: "half" }),
          text("paper", "Paper type", { width: "half", placeholder: "e.g. cream, white, glossy" }),
          choice("direction", "Page-turn direction", ["Left-to-right", "Right-to-left"], { width: "half" }),
          { id: "pageCount", type: "number", label: "Page count", width: "half" },
          choice("unit", "Measurement unit", ["Inches", "Millimetres"], { width: "half" }),
          choice("trim", "Interior trim size (inches)", ["5.5 × 8.5", "6 × 9", "6.14 × 9.21", "7 × 10", "8.25 × 11"], {
            allowOther: true,
            help: "Choose Other to enter exact custom measurements.",
          }),
        ],
      },
      {
        id: "style",
        title: "Cover style",
        fields: [
          choice("category", "Choose one design category", [
            "Picture based",
            "Text based",
            "Picture collage",
            "Illustration",
            "Abstract",
            "Creative illustration",
          ], { required: true }),
          choice("theme", "Which theme fits your book?", [
            "Romantic",
            "Notebook",
            "Fiction",
            "Religious",
            "Food & recipes",
            "Vintage",
          ], { allowOther: true }),
          url("assetsLink", "Images, author photo or references (optional)", {
            help: "A Google Drive, Dropbox or WeTransfer link.",
          }),
        ],
      },
    ],
  },
  {
    id: "content-writing",
    title: "Website Content & Copywriting",
    tagline: "Your business, competitors and voice, so we can write content that converts.",
    description:
      "We believe in designing demand. Your answers help us piece your web content together bit by bit, in a voice that sounds like you. Let's create something awesome together.",
    category: "Content",
    icon: "file-text",
    estimatedMinutes: 12,
    published: true,
    steps: [
      {
        id: "business",
        title: "Your business",
        fields: [
          text("companyName", "Company name, and any acronym we can use", { required: true }),
          text("location", "Where is your business located?", { width: "half" }),
          text("serviceArea", "Where do you offer your services?", { width: "half" }),
          text("industry", "Which industry are you in?", { width: "half" }),
          url("website", "URL of your live or test website", { width: "half" }),
        ],
      },
      {
        id: "market",
        title: "Market & competition",
        fields: [
          long("examples", "Any websites we can use as an example?"),
          list("competitors", "Your competitors", ["Competitor", "Website"]),
          long("difference", "How is your business different? How are you better than your competitors?", {
            required: true,
          }),
        ],
      },
      {
        id: "scope",
        title: "Scope of work",
        fields: [
          long("services", "List the services and/or products you offer, with a short brief on each", { required: true }),
          long("tabs", "Which website pages (tabs) should we write? Please name them all."),
          text("wordCount", "Word-count requirement per page", { placeholder: "e.g. 500 words per page" }),
        ],
      },
      {
        id: "details",
        title: "Details to include",
        fields: [
          long("contactInfo", "Contact information to show on your website", {
            help: "Address, phone numbers, email and working hours.",
          }),
          long("socialLinks", "Links to your business's social media accounts (with usernames)"),
          long("history", "A brief history of your business", { help: "Founding date, milestones, story." }),
        ],
      },
      {
        id: "identity",
        title: "Mission & audience",
        fields: [
          text("values", "Five descriptive words that define the values we should convey"),
          long("audience", "Who is your target audience? Any particular age group?"),
          long("mission", "What is your company's mission?"),
          long("vision", "What is your company's vision?"),
          choice("teamSize", "Size of your team", ["Just me", "2–10", "11–50", "51–200", "200+"]),
        ],
      },
      {
        id: "voice",
        title: "Tone & style",
        fields: [
          long("brandImage", "What sort of tone and brand image do you wish to project?"),
          choice("tone", "Tone of writing", ["Formal", "Friendly", "Neutral"], { required: true }),
          choice("english", "English standard", [
            { label: "Simple", hint: "Plain, accessible language" },
            { label: "Intermediate", hint: "Clear with some industry terms" },
            { label: "Premium", hint: "Polished and sophisticated" },
          ]),
        ],
      },
    ],
  },
  {
    id: "cv",
    title: "Resume, CV & Cover Letter",
    tagline: "Your background, skills and goals for documents that get interviews.",
    description:
      "Tell us about your career so far and where you want to go next. We'll turn it into documents that present you at your best.",
    category: "Content",
    icon: "briefcase",
    estimatedMinutes: 8,
    published: true,
    steps: [
      {
        id: "needs",
        title: "What you need",
        fields: [
          multi("documents", "Which documents should we write?", ["Resume", "CV", "Cover letter"], { required: true }),
          long("background", "Briefly describe your professional background and expertise", { required: true }),
        ],
      },
      {
        id: "education",
        title: "Education",
        fields: [
          list("education", "Your educational qualifications", ["Qualification & institution", "Timeframe"], {
            required: true,
            help: "Please include the timeframe for each qualification.",
          }),
        ],
      },
      {
        id: "experience",
        title: "Skills & experience",
        fields: [
          long("skills", "Your professional skills", { required: true }),
          list("experience", "Your work experience", ["Role & company", "Duration"], { required: true }),
          long("achievements", "Key responsibilities and achievements in these roles"),
        ],
      },
      {
        id: "goals",
        title: "Interests & goals",
        fields: [
          long("interests", "What are your interests?"),
          choice("lookingForJob", "Are you looking for a job?", YES_NO),
          multi("jobType", "What type of job?", ["On-site", "Hybrid", "Remote", "Full time", "Part time", "Contract"], {
            showIf: when("lookingForJob", "Yes"),
          }),
          text("targetRoles", "Which roles or industries are you targeting?", { showIf: when("lookingForJob", "Yes") }),
        ],
      },
    ],
  },
  {
    id: "seo",
    title: "SEO",
    tagline: "Audience, competitors and goals that shape your search strategy.",
    description:
      "Great SEO starts with understanding your buyers and your business. These questions help us build the right keyword strategy and set realistic goals together.",
    category: "Marketing",
    icon: "search",
    estimatedMinutes: 10,
    published: true,
    steps: [
      {
        id: "persona",
        title: "Your buyers",
        fields: [
          long("audience", "Who is your audience? (age, gender, interests)", { required: true }),
          long("painPoints", "What problems do your customers face?"),
          text("location", "Target location"),
          long("objections", "What objections do people raise before buying?"),
        ],
      },
      {
        id: "usp",
        title: "What sets you apart",
        fields: [
          long("offers", "Any special offers you're willing to run?"),
          long("difference", "What makes you different from your competitors?"),
        ],
      },
      {
        id: "company",
        title: "Your business",
        fields: [
          long("objective", "What is your business objective?", { required: true }),
          long("achieve", "What do you want to achieve with SEO?"),
          text("revenue", "Current revenue status (approximate, optional)"),
          choice("testimonials", "Can you give us access to testimonials and product reviews?", YES_NO),
          list("competitors", "Your main competitors", ["Competitor", "Website"]),
        ],
      },
      {
        id: "history",
        title: "SEO history & goals",
        fields: [
          long("expectations", "What are your expectations about search engine rankings?"),
          long("keywords", "Any keywords you'd like to target?"),
          choice("penalised", "Has your website ever been penalised by Google?", YES_NO_UNSURE),
          choice("agencyBefore", "Have you worked with an SEO agency or freelancer before?", YES_NO),
          long("agencyNotes", "How did it go?", { showIf: when("agencyBefore", "Yes") }),
          choice("timeframe", "Within what timeframe are you hoping to see results?", [
            "3 months",
            "6 months",
            "12 months",
            "Not sure",
          ]),
        ],
      },
      {
        id: "access",
        title: "Access",
        fields: [
          url("website", "Your website", { required: true }),
          multi("accounts", "Which of these do you already have?", [
            "Website admin / CMS panel",
            "Google Analytics",
            "Google Search Console",
            "Google Business Profile",
          ]),
          info("accessNote", "Please don't share passwords here. Once we start, we'll send instructions to grant us access securely."),
        ],
      },
    ],
  },
  {
    id: "social-media-marketing",
    title: "Social Media Marketing",
    tagline: "Objectives, platforms and targeting for your paid and organic campaigns.",
    description:
      "This brief gives us what we need to market your brand on social media. Your business details are used to set up and verify your profiles and campaigns.",
    category: "Marketing",
    icon: "megaphone",
    estimatedMinutes: 10,
    published: true,
    steps: [
      {
        id: "objective",
        title: "Project objective",
        fields: [
          multi("objectives", "What results do you want from this project?", [
            "More page likes / followers",
            "More sales",
            "Event promotion",
            "Brand awareness",
            "Website traffic",
            "Lead generation",
          ], { required: true, allowOther: true }),
          long("objectiveNotes", "Anything else about your goals?"),
        ],
      },
      {
        id: "business",
        title: "Business details",
        description: "Used to market your brand and verify your profiles.",
        fields: [
          text("businessName", "Company / business name", { required: true }),
          { id: "businessEmail", type: "email", label: "Business email address", width: "half" },
          { id: "businessPhone", type: "phone", label: "Business phone number", width: "half" },
          long("mailingAddress", "Business mailing address", {
            required: true,
            help: "Required for verification. If your business is purely online, a P.O. box address works.",
          }),
          text("location", "Business location", { width: "half" }),
          url("website", "Business website", { width: "half" }),
          text("hours", "Working hours", { width: "half" }),
          text("industry", "Category / industry", { width: "half", placeholder: "e.g. Real estate, Education, Retail" }),
        ],
      },
      {
        id: "platforms",
        title: "Platforms",
        fields: [
          multi("platforms", "Which platforms would you like to use?", [
            "Facebook",
            "Instagram",
            "LinkedIn",
            "X (Twitter)",
            "TikTok",
            "Pinterest",
            "YouTube",
            "Not sure, I'll consult my account manager",
          ], { required: true }),
          long("currentProfiles", "Links to your current social media profiles (if any)", {
            help: "Links only, please. Don't include passwords. We'll arrange secure access separately.",
          }),
        ],
      },
      {
        id: "targeting",
        title: "Targeting",
        fields: [
          long("locations", "Target locations (states, cities)"),
          long("audience", "Target audience (gender, age bracket, interests…)"),
          long("searchTerms", "Search terms or services that best represent your business"),
          long("usps", "What are your business USPs?"),
          long("avoid", "Any topics, websites, information or keywords we should NOT use?"),
        ],
      },
      {
        id: "package",
        title: "Package",
        fields: [
          text("package", "Package or budget agreed (optional)"),
          choice("duration", "Project duration", ["1 month", "3 months", "6 months", "12 months", "Ongoing"]),
        ],
      },
    ],
  },
  {
    id: "social-media-management",
    title: "Social Media Management",
    tagline: "Accounts, tone, content and approvals for day-to-day management.",
    description:
      "Help us run your social channels the way you want them run: your accounts, your voice, your visual style and how you'd like to approve content.",
    category: "Marketing",
    icon: "messages-square",
    estimatedMinutes: 6,
    published: true,
    steps: [
      {
        id: "accounts",
        title: "Your accounts",
        fields: [
          long("handles", "Which social media accounts would you like us to manage?", {
            required: true,
            help: "List the platforms and handles or profile links.",
          }),
        ],
      },
      {
        id: "voice",
        title: "Tone & content",
        fields: [
          multi("tone", "What tone should we use for your posts?", [
            "Professional",
            "Casual",
            "Informative",
            "Playful",
            "Inspirational",
          ], { allowOther: true }),
          long("themes", "Any specific themes in mind?"),
          choice("contentPrefs", "What kind of posts do you prefer?", [
            "Text-based posts",
            "Image-based posts",
            "A combination of both",
          ], { allowOther: true }),
        ],
      },
      {
        id: "visuals",
        title: "Graphics & imagery",
        fields: [
          long("designPrefs", "Any design preferences, colour schemes or brand guidelines we should follow?"),
          url("guidelinesLink", "Link to your brand guidelines (optional)"),
          choice("stockImages", "Are you okay with us using stock images?", [
            "Yes, stock images are fine",
            "No, we'll provide our own",
            "A mix of both",
          ]),
        ],
      },
      {
        id: "goals",
        title: "Research & goals",
        fields: [
          long("competitors", "Competitors or industry leaders we should monitor for trends"),
          long("hashtags", "Keywords or hashtags that are important for your brand"),
          multi("goals", "What are your primary goals for social media?", [
            "Engagement",
            "Followers",
            "Website traffic",
            "Leads / sales",
            "Brand awareness",
          ], { allowOther: true }),
        ],
      },
      {
        id: "approval",
        title: "Feedback & approval",
        fields: [
          choice("approval", "How would you like to review content before it's posted?", [
            "Each post individually",
            "In weekly batches",
            "A monthly content calendar",
            "No approval needed",
          ]),
          text("approvalNotes", "Anything else about approvals? (optional)"),
        ],
      },
    ],
  },
];
