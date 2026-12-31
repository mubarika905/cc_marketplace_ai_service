export type Artwork = { rotation: number; view: View; size: number; decoration: "Print" | "Embroidery" } & (
  | { id: number; kind: "text"; value: string; color: string; x: number; y: number }
  | { id: number; kind: "logo"; value: string; color: string; x: number; y: number });

const views = ["Front", "Back", "Left", "Right"] as const;
export type View = typeof views[number];


export function ArtLayer({item,active}:{item:Artwork;active?:Artwork}){
  function width(item: Artwork) {
    return item.kind==="text" ? Math.max(44,item.value.length*20+10) : 110;
  }


  return (
            <g
              transform={`translate(${item.x} ${item.y}) rotate(${item.rotation}) scale(${item.size})`}
              data-art={item.id} className="hoodieArtwork"
            >
              <rect x={-width(item)/2} y={item.kind==="text"?-22:-45} width={width(item)} height={item.kind==="text"?44:90} fill="transparent" pointerEvents="all"
                stroke={active?.id===item.id?"#159975":"none"} strokeDasharray="4 3" vectorEffect="non-scaling-stroke"/>
              {item.kind === "text" ? (
                <text pointerEvents="none" textAnchor="middle" dominantBaseline="middle" fill={item.color} fontSize="30" fontWeight="700">
                  {item.value}
                </text>
              ) : (
                <image pointerEvents="none" href={item.value} x="-55" y="-45" width="110" height="90" preserveAspectRatio="xMidYMid meet" />
              )}
            </g>);
}
