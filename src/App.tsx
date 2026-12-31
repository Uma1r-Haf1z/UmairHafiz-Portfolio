import { useEffect, useRef } from 'react'
import { STOPS } from './lib/layout'
import { useRoute } from './lib/router'
import { bus, scrollToStop, startWalk } from './lib/walk'
import { About } from './ui/About'
import { startAtmosphere } from './ui/atmosphere'
import { bootWorld } from './ui/boot'
import { Contact } from './ui/Contact'
import { Cursor } from './ui/Cursor'
import { Hero } from './ui/Hero'
import { keepPlace } from './ui/keepPlace'
import { Journey } from './ui/Journey'
import { Nav, NAV_LINKS } from './ui/Nav'
import { Overlay } from './ui/Overlay'
import { Preloader } from './ui/Preloader'
import { Notebook, Projects } from './ui/Projects'
import { Resume } from './ui/Resume'
import { Skills } from './ui/Skills'
import { Wayfinder } from './ui/Wayfinder'

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const route = useRoute()

  useEffect(() => {
    startAtmosphere()
    startWalk()
    const letGo = keepPlace()
    bootWorld(canvas.current!)
    const off = bus.on('enter', () => {
      document.documentElement.classList.add('is-entered')
      const linked = NAV_LINKS.find((l) => `#${l.id}` === location.hash)
      if (linked) scrollToStop(linked.stop, true)
    })
    return () => { off(); letGo() }
  }, [])

  return (
    <>
      <div className="app">
        <a className="skip" href="#main">Skip to content</a>
        <div className="sky" aria-hidden="true"><i className="sky__storm" /><i className="sky__dusk" /><i className="sky__night" /></div>
        <div className="stage" aria-hidden="true"><canvas ref={canvas} className="stage__canvas" /></div>
        <Nav inert={!!route} />
        <main id="main" tabIndex={-1} inert={!!route}>
          <Hero />
          <div className="spacer" data-stop={STOPS[1].id} />
          <About />
          <Skills />
          <Journey />
          <Projects />
          <Notebook />
          <Contact />
        </main>
        <Wayfinder />
        <Overlay />
        <Preloader />
        <Cursor />
      </div>
      <Resume />
    </>
  )
}
