/* ============================================================
   ALL THE TEXT OF THE SITE IS IN THIS FILE.
   Edit the words between the quotes, save, refresh the page.

   - To add a project / job / certificate: copy one { ... } block,
     paste it below, keep the comma between blocks.
   - To remove one: delete its { ... } block.
   - An empty link ("") shows the button greyed out.
   - Icon names you can use are listed at the bottom.
   ============================================================ */

const CONTENT = {
  name: "Yacine MAHIAOUI",
  pageTitle: "Yacine MAHIAOUI | Mechanical Engineering Portfolio",
  description: "Portfolio of Yacine MAHIAOUI, mechanical engineering student: CAD design, simulation and Formula Student projects.",
  cv: "assets/cv.pdf",                       // replace this file with your real CV
  linkedin: "https://www.linkedin.com/in/yacine-mahiaoui-2b6b0736b/",

  // These names become links to the school's website wherever they appear on Home and in About.
  // If you change how the school is written, change it here too (longest name first).
  school: {
    url: "https://www.enp-oran.dz/",
    names: ["National Polytechnic School of Oran – Maurice Audin", "National Polytechnic School of Oran", "ENPO"],
  },

  home: {
    label: ["Mechanical Engineering", "Energy Systems"],
    title: ["Engineering", "for real applications"],
    subtitle: "Mechanical Engineering Student at the National Polytechnic School of Oran",
    tags: ["CAD Design", "Simulation", "Formula Student"],
    image: "assets/img/cfd-car.jpg",
    // true: a moving 3D car is shown. Set to false when you use your own picture above.
    animated: true,
    car: { speed: 7, turn: 0.16, mouse: 0.35 },
    highlights: [
      { icon: "graduation-cap", title: "Mechanical Engineering", text: "ENPO" },
      { icon: "layers",         title: "CAD & Design",           text: "SolidWorks" },
      { icon: "waves",          title: "Simulation",             text: "ANSYS · CFD" },
      { icon: "checkered-flag", title: "Motorsport Engineering", text: "Formula Student" },
    ],
  },

  about: {
    label: "About me",
    title: ["Mechanical Engineering", "Student & Design Enthusiast"],
    text: "I’m Yacine MAHIAOUI, a Mechanical Engineering student at the National Polytechnic School of Oran – Maurice Audin (ENPO), specializing in Energy Systems. I’m passionate about mechanical design, simulation and motorsport engineering, with a strong interest in turning engineering concepts into practical solutions.",
    glanceTitle: "At a Glance",
    glance: [
      { icon: "graduation-cap", title: "Education", text: "National Polytechnic School of Oran – Maurice Audin (ENPO), Mechanical Engineering, Energy Systems" },
      { icon: "map-pin",        title: "Location",  text: "Oran, Algeria" },
      { icon: "target",         title: "Focus",     text: "CAD · Simulation · Energy · Motorsport" },
      { icon: "trending-up",    title: "Goal",      text: "Build a career in mechanical and energy systems engineering." },
    ],
    skillsTitle: "Skills",
    skills: [
      { icon: "box",              name: "SolidWorks" },
      { icon: "triangle",         name: "ANSYS" },
      { icon: "wind",             name: "CFD" },
      { icon: "thermometer",      name: "Thermal" },
      { icon: "drafting-compass", name: "CAD Design" },
      { icon: "git-branch",       name: "Git" },
    ],
  },

  projects: {
    label: "My work",
    title: ["Projects"],
    text: "A selection of academic and team projects in mechanical engineering, covering design, simulation and energy systems.",
    image: "",      // optional picture beside the title; empty = none
    // "photos", "details", "files", "tools" and "link" appear in the window opened by "View Project".
    items: [
      {
        tag: "Formula Student",
        title: "Fuel System Design",
        text: "Design and development of a complete fuel system for a Formula Student vehicle, including layout, sizing and safety.",
        image: "assets/img/fuel-cover.jpg",
        // Photos shown in the project window. Any project can have a list like this.
        photos: [
          { image: "assets/img/fuel-in-car.png",  text: "Fuel system installed in the car frame" },
          { image: "assets/img/fuel-tank.png",    text: "Tank with filler neck, straps, hatch and heat shield" },
          { image: "assets/img/fuel-side.png",    text: "Pump, filters and pressure regulator beside the tank" },
          { image: "assets/img/fuel-drawing.png", text: "General view and parts list, drawing AR31-FUEL-02" },
        ],
        details: "CAD design of the fuel system for the Aseel Racing car no. 31, built around a Suzuki GSX-R600 engine. A 7-litre tank in 2 mm 6061-T6 aluminium has baffles and a central collector with one-way flaps, so the pump keeps drawing fuel in long corners. The fuel goes through a 100 micron pre-filter, an inline pump and a 10 micron fine filter to the four-injector rail, while a regulator holds 3 bar and returns the excess to the collector. The dimensions were checked on the CAD model against the Formula Student Rules 2027; the parts still have to be built and tested.",
        // Documents shown as buttons in the project window
        files: [
          { name: "Technical Drawing (PDF)", file: "assets/docs/Fuel-System-Technical-Drawing.pdf" },
          { name: "Design Report (PDF)",     file: "assets/docs/Fuel-System-Design-Report.pdf" },
        ],
        tools: ["SolidWorks", "Technical drawing"],
        link: "",
      },
      {
        tag: "Engine Design",
        title: "Intake System – CBR600F4i",
        text: "Design of a complete intake system for a four-cylinder engine, from the air filter to the intake manifold.",
        image: "assets/img/intake-cover.jpg",
        photos: [
          { image: "assets/img/intake-system.png",         text: "Complete intake system, from the air filter to the manifold" },
          { image: "assets/img/intake-manifold-front.png", text: "Intake manifold alone, engine side with the four flanges" },
          { image: "assets/img/intake-manifold-back.png",  text: "Intake manifold alone, air inlet and curved runners" },
        ],
        details: "The air enters through a conical filter and a curved pipe, then passes through the throttle body and a narrow restrictor before reaching the plenum. The manifold joins this cylindrical plenum to four curved runners, one for each cylinder, each ending in a two-bolt flange that fixes it to the engine.",
        tools: ["SolidWorks"],
        link: "",
      },
    ],
  },

  experience: {
    label: "Experience",
    title: ["My Professional", "Experience"],
    text: "Internships, team involvement, and hands-on engineering experience that have strengthened my technical and practical skills.",
    summary: [
      { icon: "briefcase",      title: "Internships",      text: "2 industrial internships" },
      { icon: "checkered-flag", title: "Formula Student",  text: "Active team member" },
    ],
    // Each group has its own heading and timeline. Copy a whole group to add another.
    groups: [
      {
        title: "Internships",
        items: [
          { date: "Mar 2026 – Jun 2026", title: "Fiat (Stellantis)", text: "Industrial Internship – Automotive Sector", tag: "Internship" },
          { date: "Jul 2025 – Aug 2025", title: "Sonelgaz – Terga Combined Cycle Power Plant", text: "Industrial Internship – Energy Sector", tag: "Internship" },
        ],
      },
      {
        title: "Team Experience",
        items: [
          { date: "Sep 2024 – Present", title: "Aseel Racing Team – Formula Student", text: "Team Member – Fuel System", tag: "Formula Student" },
        ],
      },
    ],
  },

  certifications: {
    label: "Certifications",
    title: ["My Certifications"],
    text: "Professional certifications that validate my skills in CAD, design and engineering using SOLIDWORKS.",
    image: "",      // optional picture beside the title; empty = none
    // "image" is the picture of the certificate, "link" its official verification page.
    items: [
      {
        issuer: "SOLIDWORKS", title: "SOLIDWORKS CSWP", text: "SOLIDWORKS Design Professional",
        date: "Dec 23, 2026", verified: true,
        image: "assets/img/certificate-cswp.jpg",
        link: "https://cv.virtualtester.com/qr/?b=SLDWRKS&i=C-XGJ9ZMUT46",
      },
      {
        issuer: "SOLIDWORKS", title: "SOLIDWORKS CSWA", text: "SOLIDWORKS Design Associate",
        date: "Dec 21, 2026", verified: true,
        image: "assets/img/certificate-cswa.jpg",
        link: "https://cv.virtualtester.com/qr/?b=SLDWRKS&i=C-457YTJZH6W",
      },
    ],
  },

  contact: {
    label: "Contact",
    title: ["Let’s", "Connect"],
    text: "I’m always open to discussing new opportunities, collaborations, or engineering projects. Feel free to reach out — I’ll be happy to get in touch.",
    image: "assets/img/blueprint.svg",
    email: "yacine.mahiaoui@etu.enp-oran.dz",
    links: [
      { icon: "linkedin", title: "LinkedIn", text: "linkedin.com/in/yacine-mahiaoui-2b6b0736b", url: "https://www.linkedin.com/in/yacine-mahiaoui-2b6b0736b/" },
      { icon: "github",   title: "GitHub",   text: "github.com/yacine-mh", url: "https://github.com/yacine-mh" },
    ],
    showForm: false,      // true: shows the message form
    formTitle: "Send a Message",
    // Empty: the button opens the visitor's email app with the message filled in.
    // To receive messages directly, create a free form on formspree.io and paste
    // its address here, like "https://formspree.io/f/abcdwxyz".
    formEndpoint: "",
  },


  // ---------- Settings (the admin page changes these for you) ----------
  sections: [
    { id: "home", menu: "Home", show: true },
    { id: "about", menu: "About", show: true },
    { id: "projects", menu: "Projects", show: true },
    { id: "experience", menu: "Experience", show: true },
    { id: "certifications", menu: "Certifications", show: true },
    { id: "contact", menu: "Contact", show: true },
  ],
  theme: { main: "#0b3a7a", accent: "#1d4ea8", animations: true },
  buttons: {
    viewProjects: "View My Projects", downloadCv: "Download CV", contactMe: "Contact Me",
    viewProject: "View Project", openProject: "Open project",
    viewCertificate: "View Certificate", verifyOnline: "Verify online", verified: "Verified",
    email: "Email", formName: "Your Name", formEmail: "Your Email", formSubject: "Subject",
    formMessage: "Your Message", formSend: "Send Message",
  },

  // Only needed if you add a photo whose licence asks for a credit, for example:
  // { text: "Photographer name", url: "https://..." }
  photoCredits: [],
};

/* Icons: graduation-cap, layers, waves, checkered-flag, map-pin, target,
   trending-up, box, triangle, wind, thermometer, drafting-compass,
   git-branch, briefcase, shield, wrench, flag, mail, linkedin, github,
   calendar, download */
