const COURSES = [
  {
    id: "ms-office",
    title: "MS - Office",
    category: "office",
    categoryLabel: "Office & Accounting",
    badgeClass: "badge-office",
    code: "01",
    level: "Beginner Friendly",
    summary:
      "Master essential workplace productivity tools including MS Word, MS Excel, MS PowerPoint, and internet utilities.",
    topics: ["MS Word", "MS Excel", "PowerPoint", "Email & Internet"],
    syllabus: [
      "Document formatting, tables, and mail merge in MS Word",
      "Formulas, functions, charts, and data sorting in MS Excel",
      "Professional slide decks and animations in MS PowerPoint",
      "File management, printing, and online productivity basics"
    ]
  },
  {
    id: "photoshop",
    title: "Photoshop",
    category: "design",
    categoryLabel: "Design & Web",
    badgeClass: "badge-design",
    code: "02",
    level: "Creative Lab",
    summary:
      "Learn photo retouching, color correction, layer masking, poster creation, and social media graphics in Adobe Photoshop.",
    topics: ["Layers & Masks", "Retouching", "Posters & Banners", "Color Grading"],
    syllabus: [
      "Selection tools, background removal, and layer blending",
      "Photo restoration, skin retouching, and color adjustments",
      "Designing flyers, flex banners, thumbnails, and social posts",
      "Exporting print-ready and web-ready graphics"
    ]
  },
  {
    id: "tally",
    title: "Tally",
    category: "office",
    categoryLabel: "Office & Accounting",
    badgeClass: "badge-office",
    code: "03",
    level: "Job Oriented",
    summary:
      "Practical computerized accounting covering company creation, vouchers, inventory control, GST billing, and financial statements.",
    topics: ["Accounting Vouchers", "GST Billing", "Inventory", "Balance Sheet"],
    syllabus: [
      "Company creation, ledger groups, and double-entry accounting",
      "Day-to-day voucher entry: Payment, Receipt, Sales & Purchase",
      "GST setup, tax invoices, and basic return reports",
      "Inventory management, stock summary, and Profit & Loss reports"
    ]
  },
  {
    id: "dtp",
    title: "DTP",
    category: "design",
    categoryLabel: "Design & Web",
    badgeClass: "badge-design",
    code: "04",
    level: "Print & Layout",
    summary:
      "Desktop Publishing training for print-ready books, brochures, visiting cards, wedding invitations, and vector artwork.",
    topics: ["PageMaker / Layout", "CorelDRAW", "Print Setup", "Typography"],
    syllabus: [
      "Page layout, multi-column formatting, and book typesetting",
      "Vector illustration, logos, and visiting card design",
      "Brochure, pamphlet, and invitation card layouts",
      "Color separation, margins, bleed, and press-ready PDF export"
    ]
  },
  {
    id: "web-designing",
    title: "Web Designing",
    category: "design",
    categoryLabel: "Design & Web",
    badgeClass: "badge-design",
    code: "05",
    level: "Project Based",
    summary:
      "Build clean, responsive websites from scratch using HTML5, CSS3, responsive grids, and interactive JavaScript fundamentals.",
    topics: ["HTML5", "CSS3", "Responsive UI", "JavaScript Basics"],
    syllabus: [
      "Semantic HTML5 structure, forms, links, and media embedding",
      "Modern CSS styling with Flexbox, Grid, and mobile responsiveness",
      "Interactive navigation, forms, and DOM basics with JavaScript",
      "Building and publishing a multi-section portfolio or business site"
    ]
  },
  {
    id: "dca-pgdca",
    title: "DCA / PGDCA",
    category: "diploma",
    categoryLabel: "Diploma & Database",
    badgeClass: "badge-diploma",
    code: "06",
    level: "Comprehensive Track",
    summary:
      "Structured Diploma & Post Graduate Diploma in Computer Applications combining fundamentals, office tools, programming, and DBMS.",
    topics: ["Computer Fundamentals", "MS-Office", "Programming", "DBMS & Projects"],
    syllabus: [
      "Computer architecture, operating systems, and IT fundamentals",
      "Complete MS-Office suite and internet applications",
      "Programming concepts and database management essentials",
      "Practical assignments and academic exam preparation"
    ]
  },
  {
    id: "c-lang",
    title: "C",
    category: "programming",
    categoryLabel: "Programming & CS",
    badgeClass: "badge-programming",
    code: "07",
    level: "Core Foundation",
    summary:
      "Build rock-solid programming logic with C: variables, loops, functions, arrays, strings, pointers, structures, and file handling.",
    topics: ["Control Flow", "Arrays & Strings", "Pointers", "File Handling"],
    syllabus: [
      "Data types, operators, conditionals, and looping constructs",
      "Functions, recursion, arrays, and string manipulation",
      "Pointers, dynamic memory allocation, and structures/unions",
      "File I/O operations and logical problem solving"
    ]
  },
  {
    id: "cpp-lang",
    title: "C++",
    category: "programming",
    categoryLabel: "Programming & CS",
    badgeClass: "badge-programming",
    code: "08",
    level: "OOP Mastery",
    summary:
      "Transition into Object-Oriented Programming with classes, constructors, inheritance, polymorphism, templates, and STL.",
    topics: ["Classes & Objects", "Inheritance", "Polymorphism", "Templates & STL"],
    syllabus: [
      "Object-oriented design principles, encapsulation, and constructors",
      "Function & operator overloading and memory management",
      "Single, multilevel, and multiple inheritance with virtual functions",
      "Exception handling, file streams, and STL containers"
    ]
  },
  {
    id: "java",
    title: "JAVA",
    category: "programming",
    categoryLabel: "Programming & CS",
    badgeClass: "badge-programming",
    code: "09",
    level: "Industry Core",
    summary:
      "Learn Core Java from syntax and OOP architecture to packages, exception handling, collections, and multithreaded programs.",
    topics: ["Core Java", "OOP Architecture", "Collections", "Exception Handling"],
    syllabus: [
      "JVM fundamentals, data types, and object-oriented programming in Java",
      "Interfaces, abstract classes, packages, and access modifiers",
      "Exception handling, String handling, and file streams",
      "Collections Framework (List, Set, Map) and multithreading basics"
    ]
  },
  {
    id: "python",
    title: "Python",
    category: "programming",
    categoryLabel: "Programming & CS",
    badgeClass: "badge-programming",
    code: "10",
    level: "High Demand",
    summary:
      "Write clean, expressive Python code covering data structures, functions, modules, OOP, file automation, and problem solving.",
    topics: ["Python Syntax", "Lists & Dicts", "Functions & Modules", "OOP in Python"],
    syllabus: [
      "Variables, control flow, loops, and Pythonic coding style",
      "Lists, tuples, sets, dictionaries, and comprehensions",
      "Functions, lambda expressions, modules, and error handling",
      "Object-oriented Python, file handling, and mini console projects"
    ]
  },
  {
    id: "data-structures",
    title: "Data Structures",
    category: "programming",
    categoryLabel: "Programming & CS",
    badgeClass: "badge-programming",
    code: "11",
    level: "Interview & Exam Prep",
    summary:
      "Master algorithmic thinking with stacks, queues, linked lists, trees, graphs, sorting, searching, and complexity analysis.",
    topics: ["Linked Lists", "Stacks & Queues", "Trees & Graphs", "Sorting & Searching"],
    syllabus: [
      "Time and space complexity analysis (Big-O notation)",
      "Linear structures: arrays, singly/doubly linked lists, stacks, queues",
      "Non-linear structures: binary trees, BST, traversals, and graph basics",
      "Classic searching and sorting algorithms with implementation practice"
    ]
  },
  {
    id: "oracle-dbms",
    title: "ORACLE (DBMS)",
    category: "diploma",
    categoryLabel: "Diploma & Database",
    badgeClass: "badge-diploma",
    code: "12",
    level: "Database Track",
    summary:
      "Understand relational databases deeply with SQL queries, table design, normalization, joins, subqueries, and PL/SQL basics.",
    topics: ["RDBMS & ER Model", "SQL Queries", "Joins & Subqueries", "PL/SQL Basics"],
    syllabus: [
      "Database concepts, keys, ER modeling, and normalization",
      "DDL, DML, DCL commands and constraints in Oracle SQL",
      "Aggregate functions, GROUP BY, joins, views, and subqueries",
      "Introduction to PL/SQL blocks, cursors, triggers, and procedures"
    ]
  }
];

const coursesGrid = document.getElementById("coursesGrid");
const courseSearch = document.getElementById("courseSearch");
const filterButtons = document.querySelectorAll(".filter-btn");
const emptyState = document.getElementById("emptyState");
const resetFilterBtn = document.getElementById("resetFilterBtn");

const courseModal = document.getElementById("courseModal");
const modalCloseBtn = document.getElementById("modalCloseBtn");
const modalCategory = document.getElementById("modalCategory");
const modalTitle = document.getElementById("modalTitle");
const modalDesc = document.getElementById("modalDesc");
const modalTopics = document.getElementById("modalTopics");
const modalInquireBtn = document.getElementById("modalInquireBtn");

const toastEl = document.getElementById("toast");

const menuToggle = document.getElementById("menuToggle");
const navMenu = document.getElementById("navMenu");

let activeCategory = "all";
let searchQuery = "";
let selectedModalCourse = null;

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove("hidden");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastEl.classList.add("hidden");
  }, 2600);
}

function renderCourses() {
  const query = searchQuery.trim().toLowerCase();
  const filtered = COURSES.filter((course) => {
    const matchesCategory = activeCategory === "all" || course.category === activeCategory;
    const haystack = `${course.title} ${course.categoryLabel} ${course.summary} ${course.topics.join(" ")}`.toLowerCase();
    const matchesSearch = !query || haystack.includes(query);
    return matchesCategory && matchesSearch;
  });

  if (filtered.length === 0) {
    coursesGrid.innerHTML = "";
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");
  coursesGrid.innerHTML = filtered
    .map(
      (course) => `
      <article class="course-card">
        <div>
          <div class="course-card-top">
            <span class="course-badge ${course.badgeClass}">${course.categoryLabel}</span>
            <span class="course-code">COURSE ${course.code}</span>
          </div>
          <h3>${course.title}</h3>
          <p>${course.summary}</p>
          <div class="course-topics">
            ${course.topics.map((topic) => `<span class="topic-chip">${topic}</span>`).join("")}
          </div>
        </div>
        <div class="course-card-footer">
          <span class="course-level">● ${course.level}</span>
          <div class="course-actions">
            <button type="button" class="btn btn-outline btn-sm view-syllabus-btn" data-id="${course.id}">
              Syllabus
            </button>
            <button type="button" class="btn btn-primary btn-sm quick-enroll-btn" data-course="${course.title}">
              Inquire
            </button>
          </div>
        </div>
      </article>
    `
    )
    .join("");
}

function openCourseModal(courseId) {
  const course = COURSES.find((item) => item.id === courseId);
  if (!course) return;

  selectedModalCourse = course.title;
  modalCategory.textContent = course.categoryLabel;
  modalTitle.textContent = course.title;
  modalDesc.textContent = course.summary;
  modalTopics.innerHTML = course.syllabus.map((item) => `<li>${item}</li>`).join("");
  courseModal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closeCourseModal() {
  courseModal.classList.add("hidden");
  document.body.style.overflow = "";
}

function jumpToInquiry(courseTitle) {
  document.getElementById("contact").scrollIntoView({ behavior: "smooth" });
  if (courseTitle) {
    showToast(`Contact us for ${courseTitle}: 9849896951 | amktnk@gmail.com`);
  }
}

// Event listeners for filters & search
filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    filterButtons.forEach((item) => item.classList.remove("active"));
    btn.classList.add("active");
    activeCategory = btn.dataset.category;
    renderCourses();
  });
});

courseSearch.addEventListener("input", (event) => {
  searchQuery = event.target.value;
  renderCourses();
});

resetFilterBtn.addEventListener("click", () => {
  activeCategory = "all";
  searchQuery = "";
  courseSearch.value = "";
  filterButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.category === "all"));
  renderCourses();
});

// Delegated clicks on course cards
coursesGrid.addEventListener("click", (event) => {
  const syllabusBtn = event.target.closest(".view-syllabus-btn");
  if (syllabusBtn) {
    openCourseModal(syllabusBtn.dataset.id);
    return;
  }

  const enrollBtn = event.target.closest(".quick-enroll-btn");
  if (enrollBtn) {
    jumpToInquiry(enrollBtn.dataset.course);
  }
});

// Modal handlers
modalCloseBtn.addEventListener("click", closeCourseModal);
courseModal.addEventListener("click", (event) => {
  if (event.target === courseModal) {
    closeCourseModal();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !courseModal.classList.contains("hidden")) {
    closeCourseModal();
  }
});
modalInquireBtn.addEventListener("click", () => {
  const chosen = selectedModalCourse;
  closeCourseModal();
  jumpToInquiry(chosen);
});

// Copy buttons
document.querySelectorAll(".copy-btn").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const value = btn.dataset.copy;
    try {
      await navigator.clipboard.writeText(value);
      showToast(`Copied: ${value}`);
    } catch {
      showToast(`Contact: ${value}`);
    }
  });
});

// Mobile menu toggle
menuToggle.addEventListener("click", () => {
  const isOpen = navMenu.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

navMenu.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    navMenu.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  });
});

// Staff Login & Forgot Password modal handlers (unified same-origin auth)
const loginBtn = document.getElementById("loginBtn");
const loginModal = document.getElementById("loginModal");
const loginCloseBtn = document.getElementById("loginCloseBtn");
const loginView = document.getElementById("loginView");
const forgotView = document.getElementById("forgotView");

const loginForm = document.getElementById("loginForm");
const loginUsername = document.getElementById("loginUsername");
const loginPassword = document.getElementById("loginPassword");
const loginTogglePw = document.getElementById("loginTogglePw");
const loginError = document.getElementById("loginError");
const loginSuccess = document.getElementById("loginSuccess");
const loginSubmitBtn = document.getElementById("loginSubmitBtn");

const openForgotBtn = document.getElementById("openForgotBtn");
const backToLoginBtn = document.getElementById("backToLoginBtn");
const forgotError = document.getElementById("forgotError");
const forgotInfo = document.getElementById("forgotInfo");
const forgotRequestForm = document.getElementById("forgotRequestForm");
const forgotEmail = document.getElementById("forgotEmail");
const forgotRequestBtn = document.getElementById("forgotRequestBtn");

const forgotResetForm = document.getElementById("forgotResetForm");
const forgotOtp = document.getElementById("forgotOtp");
const forgotNewPassword = document.getElementById("forgotNewPassword");
const forgotConfirmPassword = document.getElementById("forgotConfirmPassword");
const forgotTogglePw = document.getElementById("forgotTogglePw");
const forgotResetBtn = document.getElementById("forgotResetBtn");
const forgotResendBtn = document.getElementById("forgotResendBtn");

let pendingResetEmail = "";

function showLoginError(message) {
  loginError.textContent = message;
  loginError.classList.remove("hidden");
  if (loginSuccess) loginSuccess.classList.add("hidden");
}

function clearLoginAlerts() {
  loginError.textContent = "";
  loginError.classList.add("hidden");
  if (loginSuccess) {
    loginSuccess.textContent = "";
    loginSuccess.classList.add("hidden");
  }
}

function showLoginSuccess(message) {
  clearLoginAlerts();
  if (loginSuccess) {
    loginSuccess.textContent = message;
    loginSuccess.classList.remove("hidden");
  }
}

function showForgotError(message) {
  forgotError.textContent = message;
  forgotError.classList.remove("hidden");
}

function clearForgotAlerts() {
  forgotError.textContent = "";
  forgotError.classList.add("hidden");
  forgotInfo.textContent = "";
  forgotInfo.classList.add("hidden");
}

function showLoginView(successMessage = "") {
  if (forgotView) forgotView.classList.add("hidden");
  if (loginView) loginView.classList.remove("hidden");
  if (successMessage) {
    showLoginSuccess(successMessage);
  }
  setTimeout(() => loginUsername.focus(), 50);
}

function showForgotView() {
  clearForgotAlerts();
  if (loginView) loginView.classList.add("hidden");
  if (forgotView) forgotView.classList.remove("hidden");
  forgotRequestForm.classList.remove("hidden");
  forgotResetForm.classList.add("hidden");
  forgotOtp.value = "";
  forgotNewPassword.value = "";
  forgotConfirmPassword.value = "";
  const typed = loginUsername.value.trim();
  if (typed.includes("@") && !forgotEmail.value) {
    forgotEmail.value = typed;
  }
  setTimeout(() => forgotEmail.focus(), 50);
}

function openLoginModal(initialError = "") {
  showLoginView();
  if (initialError) {
    showLoginError(initialError);
  } else {
    clearLoginAlerts();
  }
  loginModal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  setTimeout(() => loginUsername.focus(), 50);
}

function closeLoginModal() {
  loginModal.classList.add("hidden");
  document.body.style.overflow = "";
}

if (loginModal) {
  if (loginBtn) {
    loginBtn.addEventListener("click", () => openLoginModal());
  }
  loginCloseBtn.addEventListener("click", closeLoginModal);
  loginModal.addEventListener("click", (event) => {
    if (event.target === loginModal) {
      closeLoginModal();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !loginModal.classList.contains("hidden")) {
      closeLoginModal();
    }
  });

  loginTogglePw.addEventListener("click", () => {
    const showing = loginPassword.type === "text";
    loginPassword.type = showing ? "password" : "text";
    loginTogglePw.textContent = showing ? "Show" : "Hide";
    loginTogglePw.setAttribute("aria-pressed", String(!showing));
    loginTogglePw.setAttribute("aria-label", showing ? "Show password" : "Hide password");
  });

  if (openForgotBtn) {
    openForgotBtn.addEventListener("click", showForgotView);
  }
  if (backToLoginBtn) {
    backToLoginBtn.addEventListener("click", () => {
      clearLoginAlerts();
      showLoginView();
    });
  }
  if (forgotTogglePw) {
    forgotTogglePw.addEventListener("click", () => {
      const showing = forgotNewPassword.type === "text";
      forgotNewPassword.type = showing ? "password" : "text";
      forgotConfirmPassword.type = showing ? "password" : "text";
      forgotTogglePw.textContent = showing ? "Show" : "Hide";
      forgotTogglePw.setAttribute("aria-pressed", String(!showing));
      forgotTogglePw.setAttribute("aria-label", showing ? "Show password" : "Hide password");
    });
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearLoginAlerts();

    const username = loginUsername.value.trim();
    const password = loginPassword.value;
    if (!username || !password) {
      showLoginError("Please enter both username/email and password.");
      return;
    }

    loginSubmitBtn.disabled = true;
    loginSubmitBtn.textContent = "Verifying...";

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username, password })
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.ok) {
        showLoginError(data.error || "Invalid username/email or password. Access denied.");
        loginPassword.select();
        return;
      }

      loginSubmitBtn.textContent = "Opening Portal...";
      showToast(`Welcome, ${data.user?.username || username}! Opening Student CRUD Portal...`);
      window.location.href = data.redirect_url || "/portal";
    } catch {
      showLoginError("Unable to reach the authentication server. Please verify server.py is running.");
    } finally {
      if (loginSubmitBtn.textContent !== "Opening Portal...") {
        loginSubmitBtn.disabled = false;
        loginSubmitBtn.textContent = "Login & Open CRUD Portal";
      }
    }
  });

  async function requestPasswordResetOtp(email) {
    clearForgotAlerts();
    forgotRequestBtn.disabled = true;
    forgotRequestBtn.textContent = "Sending OTP...";

    try {
      const response = await fetch("/api/auth/forgot-password/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email })
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.ok) {
        showForgotError(data.error || "Could not send OTP to that email address.");
        return;
      }

      pendingResetEmail = email;

      forgotInfo.textContent = data.message || "A 6-digit OTP has been sent to your email. Please enter it below.";
      forgotInfo.classList.remove("hidden");

      forgotRequestForm.classList.add("hidden");
      forgotResetForm.classList.remove("hidden");
      setTimeout(() => forgotOtp.focus(), 50);
    } catch {
      showForgotError("Unable to reach the server. Please verify server.py is running.");
    } finally {
      forgotRequestBtn.disabled = false;
      forgotRequestBtn.textContent = "Send OTP to Email";
    }
  }

  if (forgotRequestForm) {
    forgotRequestForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const email = forgotEmail.value.trim();

      if (!email) {
        showForgotError("Please enter your registered Email address.");
        return;
      }
      await requestPasswordResetOtp(email);
    });
  }

  if (forgotResendBtn) {
    forgotResendBtn.addEventListener("click", async () => {
      if (!pendingResetEmail) {
        showForgotView();
        return;
      }
      await requestPasswordResetOtp(pendingResetEmail);
    });
  }

  if (forgotResetForm) {
    forgotResetForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      forgotError.classList.add("hidden");

      const otp = forgotOtp.value.trim();
      const newPassword = forgotNewPassword.value;
      const confirmPassword = forgotConfirmPassword.value;

      if (!otp || otp.length !== 6) {
        showForgotError("Please enter the 6-digit verification code.");
        forgotOtp.focus();
        return;
      }
      if (!newPassword || newPassword.length < 6) {
        showForgotError("New password must be at least 6 characters long.");
        forgotNewPassword.focus();
        return;
      }
      if (newPassword !== confirmPassword) {
        showForgotError("New password and confirm password do not match.");
        forgotConfirmPassword.focus();
        return;
      }

      forgotResetBtn.disabled = true;
      forgotResetBtn.textContent = "Updating Password...";

      try {
        const response = await fetch("/api/auth/forgot-password/reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            email: pendingResetEmail,
            otp,
            new_password: newPassword
          })
        });
        const data = await response.json().catch(() => ({}));

        if (!response.ok || !data.ok) {
          showForgotError(data.error || "Could not reset password. Please check the code.");
          return;
        }

        loginUsername.value = pendingResetEmail;
        loginPassword.value = "";
        showToast("Password updated! Please log in with your new password.");
        showLoginView(data.message || "Password updated! Please log in with your new password.");
        setTimeout(() => loginPassword.focus(), 80);
      } catch {
        showForgotError("Unable to reach the server. Please try again.");
      } finally {
        forgotResetBtn.disabled = false;
        forgotResetBtn.textContent = "Update Password";
      }
    });
  }

  // Auto-open login modal when redirected from protected /portal route
  const params = new URLSearchParams(window.location.search);
  if (params.get("login") === "1") {
    const redirectError = params.get("error") || "";
    openLoginModal(redirectError);
    window.history.replaceState({}, document.title, window.location.pathname);
  }
}

// Footer year & initial render
document.getElementById("currentYear").textContent = new Date().getFullYear();
renderCourses();

// Detect native Android APK WebView and hide redundant download/install buttons
const isNativeApk = /AIMComputersApp/i.test(navigator.userAgent);
if (isNativeApk) {
  document.body.classList.add("in-mobile-app");
  const downloadApkBtn = document.getElementById("downloadApkBtn");
  if (downloadApkBtn) downloadApkBtn.classList.add("hidden");
}

// Mobile bottom-nav login button
const mobileLoginBtn = document.getElementById("mobileLoginBtn");
if (mobileLoginBtn && loginModal) {
  mobileLoginBtn.addEventListener("click", () => openLoginModal());
}

// PWA Service Worker registration & 1-tap Install App prompt
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

let deferredInstallPrompt = null;
const installAppBtn = document.getElementById("installAppBtn");
const iosInstallBanner = document.getElementById("iosInstallBanner");
const iosInstallClose = document.getElementById("iosInstallClose");

const isStandalone =
  window.matchMedia("(display-mode: standalone)").matches ||
  window.navigator.standalone === true;

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  if (installAppBtn && !isStandalone) {
    installAppBtn.classList.remove("hidden");
  }
});

if (installAppBtn) {
  installAppBtn.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    if (outcome === "accepted") {
      installAppBtn.classList.add("hidden");
      showToast("AIM COMPUTERS App installed!");
    }
  });
}

window.addEventListener("appinstalled", () => {
  if (installAppBtn) installAppBtn.classList.add("hidden");
  if (iosInstallBanner) iosInstallBanner.classList.add("hidden");
});

const isIosSafari =
  /iPad|iPhone|iPod/.test(navigator.userAgent) &&
  !window.MSStream &&
  /Safari/.test(navigator.userAgent) &&
  !/CriOS|FxiOS/.test(navigator.userAgent);

if (isIosSafari && !isStandalone && iosInstallBanner && !sessionStorage.getItem("iosInstallDismissed")) {
  iosInstallBanner.classList.remove("hidden");
}
if (iosInstallClose && iosInstallBanner) {
  iosInstallClose.addEventListener("click", () => {
    iosInstallBanner.classList.add("hidden");
    sessionStorage.setItem("iosInstallDismissed", "1");
  });
}
