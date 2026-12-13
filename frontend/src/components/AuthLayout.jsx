import { Wordmark } from './Navbar.jsx'

/** Shared frame for sign in and register: a black panel on the left, the form on the right. */
export default function AuthLayout({ title, lede, children, footer }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-[1fr_minmax(0,1.05fr)]">
      <aside className="on-dark relative m-3 hidden flex-col justify-between overflow-hidden rounded-[36px] bg-black p-10 text-white lg:flex xl:p-14">
        <Wordmark className="!text-white" />
        <div>
          <p className="font-display text-[clamp(56px,6vw,96px)] font-extrabold leading-[.9] tracking-[-0.058em]">
            <span className="rise inline-block" style={{ '--i': 1 }}>Pick a date.</span>
            <br />
            <span className="rise inline-block text-signal" style={{ '--i': 3 }}>Take a seat.</span>
          </p>
          <ul className="rise mt-10 grid max-w-[44ch] gap-3 text-[17px] text-[#d8d7d1]" style={{ '--i': 5 }}>
            <li>See how many seats are left before you book.</li>
            <li>Choose how many tickets you need and see the total up front.</li>
            <li>Cancel any booking until the event starts.</li>
          </ul>
        </div>
      </aside>

      <main id="main" className="flex flex-col px-5 py-6 sm:px-10">
        <div className="lg:hidden"><Wordmark /></div>
        <div className="page-in mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-center py-10">
          <h1 className="font-display text-[clamp(40px,5vw,56px)] font-extrabold leading-[.95] tracking-[-0.05em]">{title}</h1>
          <p className="mt-3 text-lg text-ink-2">{lede}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-8 text-[15px] text-ink-2">{footer}</p>
        </div>
      </main>
    </div>
  )
}