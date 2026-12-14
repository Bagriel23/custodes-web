/** Iron corner straps riveted to the timber frames. */
export function FrameFittings() {
  return (
    <span className="fittings" aria-hidden="true">
      {["nw", "ne", "sw", "se"].map(position => (
        <svg key={position} className={"fitting " + position} viewBox="0 0 56 56" fill="none">
          <path d="M1 1h53l-4 8H15l-6 6v35l-8 4z" fill="#404345" stroke="#151719"/>
          <path d="M2 2h49M2 3v47M13 9l-4 4" stroke="#8f8c79" strokeWidth="1.15"/>
          <path d="m3 9 6-6M3 13 10 6" stroke="#68685c" strokeWidth=".65"/>
          {[[6,6],[42,5],[5,42]].map(([x,y]) => (
            <g key={x+"-"+y}>
              <circle cx={x} cy={y} r="2.25" fill="#131315"/>
              <circle cx={x} cy={y-.6} r="1.65" fill="#928c79"/>
              <path d={`m${x-.8} ${y+.1} 1.6-1`} stroke="#505453" strokeWidth=".7"/>
            </g>
          ))}
        </svg>
      ))}
    </span>
  );
}
