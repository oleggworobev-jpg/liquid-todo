/**
 * The "Liquid Glass" background: large, slowly drifting colour blobs layered
 * under heavy blur. Because the Electron window is transparent, these blobs
 * are what the frosted panels actually refract.
 */
export function AuroraBackground() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* base wash */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#eef2fb] via-[#e7ecf7] to-[#f4eef7] dark:from-[#0a0f1e] dark:via-[#0c1226] dark:to-[#150f24]" />

      {/* colour blobs */}
      <div className="absolute -left-[18%] -top-[16%] h-[62%] w-[78%] animate-float-slow rounded-full bg-[radial-gradient(circle_at_35%_35%,#7cc4ff_0%,#4f8cff_38%,transparent_72%)] opacity-70 blur-[64px] dark:opacity-40" />
      <div className="absolute -right-[24%] top-[6%] h-[58%] w-[70%] animate-float-slower rounded-full bg-[radial-gradient(circle_at_60%_40%,#ffa8d8_0%,#c07dff_45%,transparent_74%)] opacity-60 blur-[70px] dark:opacity-35" />
      <div className="absolute -bottom-[22%] left-[4%] h-[62%] w-[84%] animate-float-slow rounded-full bg-[radial-gradient(circle_at_50%_50%,#8ef0d2_0%,#5cc8ff_45%,transparent_76%)] opacity-55 blur-[72px] [animation-delay:-6s] dark:opacity-30" />
      <div className="absolute bottom-[6%] right-[-10%] h-[46%] w-[56%] animate-float-slower rounded-full bg-[radial-gradient(circle_at_50%_50%,#ffd9a3_0%,#ff9bb5_50%,transparent_76%)] opacity-45 blur-[64px] [animation-delay:-9s] dark:opacity-25" />

      {/* fine grain: keeps large gradients from banding */}
      <div
        className="absolute inset-0 opacity-[0.06] mix-blend-overlay dark:opacity-[0.09]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />

      {/* top specular sheen, a classic Big Sur touch */}
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-white/60 to-transparent dark:from-white/[0.07]" />
    </div>
  );
}
