import { useRef, useState } from 'react'
import './game-shelf.css'

const games = [
  {
    title: '墨阵守关',
    description: '转符招兵，吞噬养成，守住水墨山关。',
    href: '/ink-pass/',
    image: '/ink-pass/assets/pass.webp',
  },
  {
    title: '烽渡',
    description: '沿水陆调兵，夺城产兵，在途中截击敌军。',
    href: '/ink-siege/',
    image: '/ink-siege/assets/river.webp',
  },
]

export default function GameShelf() {
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)

  function open() {
    dialog.current?.showModal()
    setExpanded(true)
  }

  function close() {
    dialog.current?.close()
  }

  return (
    <>
      <button
        className="game-shelf-trigger"
        type="button"
        ref={trigger}
        aria-haspopup="dialog"
        aria-expanded={expanded}
        aria-controls="bitfox-games"
        onClick={open}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M5 6h10a3 3 0 0 1 2.9 2.4l.8 3.7a2.1 2.1 0 0 1-3.5 2l-2.3-2H7.1l-2.3 2a2.1 2.1 0 0 1-3.5-2l.8-3.7A3 3 0 0 1 5 6Zm1.4 2v3.4m-1.7-1.7h3.4m5.9-.8h.05m1.8 1.7h.05" />
        </svg>
        游戏
      </button>
      <dialog
        className="game-shelf"
        id="bitfox-games"
        ref={dialog}
        aria-labelledby="bitfox-games-title"
        onClick={event => { if (event.target === event.currentTarget) close() }}
        onClose={() => {
          setExpanded(false)
          trigger.current?.focus()
        }}
      >
        <div className="game-shelf-content">
          <header>
            <h2 id="bitfox-games-title">BitFox 游戏</h2>
            <button type="button" onClick={close} aria-label="关闭游戏入口">
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg>
            </button>
          </header>
          {expanded && (
            <nav aria-label="游戏列表">
              {games.map(game => (
                <a key={game.href} href={game.href}>
                  <img src={game.image} alt="" width="192" height="120" />
                  <div>
                    <strong>{game.title}</strong>
                    <p>{game.description}</p>
                  </div>
                  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 10h12m-5-5 5 5-5 5" /></svg>
                </a>
              ))}
            </nav>
          )}
        </div>
      </dialog>
    </>
  )
}
