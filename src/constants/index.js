// index.js
export const servicesData = [
  {
    title: "Frontend Development",
    description:
      "Your business deserves a fast, visually engaging, and future-proof user interface. I build modern web experiences with clean component architecture, responsive layouts, and smooth interactions—ensuring clarity and performance across every screen.",
    items: [
      {
        title: "UI Engineering",
        description:
          "(Component Architecture, Reusable Patterns, Design Systems)",
      },
      {
        title: "Frontend Excellence",
        description: "(React, Vue, TypeScript, Interactive UI/UX)",
      },
      {
        title: "Responsive Design",
        description:
          "(Mobile-first Layouts, Accessibility, Cross-browser Consistency)",
      },
    ],
  },
  {
    title: "Performance & Experience",
    description:
      "Users expect speed and fluid interaction. I optimize rendering, reduce bundle sizes, and create seamless animations so interfaces feel fast, intuitive, and enjoyable on every device.",
    items: [
      {
        title: "Performance Optimization",
        description: "(Lazy Loading, Code Splitting, Lighthouse 90+ Scores)",
      },
      {
        title: "UX Enhancements",
        description: "(Animations, Micro-interactions, Smooth Navigation)",
      },
      {
        title: "State Management",
        description: "(Context API, Redux, Scalable State Patterns)",
      },
    ],
  },
  {
    title: "Accessibility & SEO",
    description:
      "Great interfaces are inclusive and discoverable. I implement accessibility standards and technical SEO foundations to ensure your application reaches more users and performs well in search results.",
    items: [
      {
        title: "Accessibility",
        description: "(ARIA Standards, Semantic HTML, Inclusive Design)",
      },
      {
        title: "Technical SEO",
        description: "(Metadata, Structured Data, Performance-friendly Markup)",
      },
      {
        title: "Code Quality",
        description: "(Refactoring, Maintainable Structure, Clean Components)",
      },
    ],
  },
];
export const projects = [
  {
    id: 1,
    name: "WebGL Black Hole",
    description:
      "An interactive 3D gravitational lensing simulation built with Three.js, custom GLSL shaders, and Vanilla JavaScript. Features a multi-pass camera-angle distortion pipeline, custom downsample/upsample bloom, relativistic Doppler beaming across the accretion disc, a procedural 3D Perlin noise nebula, and a cinematic GSAP camera intro with dynamic FOV.",
    href: "https://isalevent-black-hole.vercel.app/",
    github: "https://github.com/IsaLewent/Black-Hole",
    disabled: false,
    image: "/assets/projects/webgl-black-hole.webp",
    frameworks: [
      { id: 1, name: "Three.js (WebGL)" },
      { id: 2, name: "GLSL Shaders" },
      { id: 3, name: "Post-Processing" },
      { id: 4, name: "GSAP" },
      { id: 5, name: "Vite" },
      { id: 6, name: "Tweakpane" },
    ],
  },
  {
    id: 2,
    name: "Particles Hurricane",
    description:
      "An interactive 3D GPGPU tornado and storm simulation built with Three.js, WebGL2, custom GLSL shaders, and GPUComputationRenderer. Simulates 16,000+ curl-noise turbulent particles in a single draw call with procedural in-funnel lightning, WebGL2 hardware GPU timer queries, and a cinematic GSAP spline camera intro.",
    href: "https://isalevent-particleshurricane.vercel.app/",
    github: "https://github.com/IsaLewent/ParticlesHurricane",
    disabled: false,
    image: "/assets/projects/particles-hurricane.webp",
    frameworks: [
      { id: 1, name: "Three.js (WebGL2)" },
      { id: 2, name: "GPGPU" },
      { id: 3, name: "GLSL Shaders" },
      { id: 4, name: "GSAP" },
      { id: 5, name: "Vite" },
      { id: 6, name: "Tweakpane" },
    ],
  },
  {
    id: 3,
    name: "Mia-RoomFolio",
    description:
      "An interactive, cozy 3D isometric room portfolio built with Three.js, GSAP, Blender, and Vite. Uses 4K WebP baked lightmaps modeled in Blender to eliminate real-time lighting overhead while delivering smooth camera transitions and interactive room objects.",
    href: "https://mia-room-folio.vercel.app/",
    github: "https://github.com/IsaLewent/Mia-RoomFolio",
    disabled: false,
    image: "/assets/projects/mia-room-folio.webp",
    frameworks: [
      { id: 1, name: "Three.js (WebGL)" },
      { id: 2, name: "GSAP" },
      { id: 3, name: "Blender" },
      { id: 4, name: "4K Baked Lightmaps" },
      { id: 5, name: "Vite" },
    ],
  },
  {
    id: 4,
    name: "Circular Particles",
    description:
      "An interactive real-time GPGPU particle flow field simulating 65,000+ (256x256) particles across dual position and velocity FBO textures with 3D Perlin noise shaders and raycaster-driven pointer repulsion and dispersion.",
    href: "https://github.com/IsaLewent/CircularParticles",
    github: "https://github.com/IsaLewent/CircularParticles",
    isRepoOnly: true,
    disabled: false,
    image: "/assets/projects/circular-particles.webp",
    frameworks: [
      { id: 1, name: "Three.js (WebGL)" },
      { id: 2, name: "GPGPU (Dual FBO)" },
      { id: 3, name: "GLSL Shaders" },
      { id: 4, name: "Raycaster" },
    ],
  },
  {
    id: 5,
    name: "Personal Portfolio",
    description:
      "A performance-focused 3D interactive creative developer portfolio built with React, React Three Fiber, Drei, GSAP (ScrollTrigger & SplitText), Tailwind CSS, and a custom Blender-modeled 3D planet scene with custom GLSL shader intro transitions.",
    href: "https://isalevent-portfolio.vercel.app/",
    github: "https://github.com/IsaLewent/Porfolio-Web-Site2",
    disabled: false,
    image: "/assets/projects/third-portfolio.webp",
    frameworks: [
      { id: 1, name: "React" },
      { id: 2, name: "React Three Fiber" },
      { id: 3, name: "Drei" },
      { id: 4, name: "GSAP" },
      { id: 5, name: "Tailwind CSS" },
      { id: 6, name: "Blender" },
    ],
  },
];

export const socials = [
  { name: "Instagram", href: "https://www.instagram.com/isalewent/" },

  {
    name: "LinkedIn",
    href: "https://www.linkedin.com/in/isa-levent-7b6a41394/",
  },
  { name: "GitHub", href: "https://github.com/IsaLewent" },
];
