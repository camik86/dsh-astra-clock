import { clocks, dayOffset, watchMinute } from './time.js'

/** The Host schema is the only place Config is declared; the browser face receives SyncedConfig refs. */
function syncedField(config, key) {
  const field = config && config[key]
  return field && typeof field.get === 'function' ? field : null
}

export function plugin(React) {
  const h=React.createElement
  return { inject:['slots','locale'], apply(ctx, config) {
    ctx.effect(()=>ctx.locale.register('astraClock',{
      zh:{prior:'昨日',next:'明日'},en:{prior:'−1d',next:'+1d'}
    }))
    const t=ctx.locale.bind('astraClock'), nodes=new Set()
    const field=syncedField(config,'timeZones')
    const readZones=()=>{
      if(field)return field.get()
      const plain=config&&config.timeZones
      return Array.isArray(plain)?plain:undefined
    }
    function Clock() {
      const [now,setNow]=React.useState(Date.now)
      const [zones,setZones]=React.useState(readZones)
      React.useEffect(()=>watchMinute(setNow),[])
      React.useEffect(()=>{
        if(!field||typeof field.subscribe!=='function')return
        const sync=()=>setZones(readZones())
        sync()
        return field.subscribe(sync)
      },[])
      const pair=clocks(now,zones)
      return h('div',{className:'astra-pair'},pair.map(clock=>{
        const offset=dayOffset(pair[0].date,clock.date)
        const badge=offset===-1?t('prior'):offset===1?t('next'):offset!==0?(offset>0?'+':'−')+Math.abs(offset)+'d':null
        return h('div',{key:clock.timeZone,title:`${clock.label} (${clock.timeZone}) · ${clock.date} ${clock.time}`},
          h('div',{className:'astra-city'},h('span',{'aria-hidden':true},clock.icon),
            h('span',{className:'astra-name'},clock.label),
            badge&&h('small',null,badge)),
          h('time',{dateTime:`${clock.date}T${clock.time}`},clock.time))
      }))
    }
    function Layer({wide,children}) {
      const ref=React.useRef(null)
      React.useLayoutEffect(()=>{const el=ref.current;if(el){nodes.add(el);return ()=>nodes.delete(el)}},[wide])
      if(!wide)return children
      return h('div',{className:'astra-clocks',ref},h('style',null,`
        .astra-clocks{width:100%;min-width:0;container-type:inline-size}
        .astra-new-session{display:flex;width:100%;min-width:0}
        .astra-pair,.astra-pair>div,.astra-city{display:flex;align-items:center;white-space:nowrap}
        .astra-pair{justify-content:space-evenly;flex-wrap:wrap;gap:2px 6px;line-height:19px;padding-bottom:7px;color:var(--dsw-alias-label-primary)}
        .astra-pair>div{flex:0 0 auto;max-width:100%;min-width:0;gap:5px}
        .astra-city{gap:3px;min-width:0;font-size:12px;color:var(--dsw-alias-label-secondary)}
        .astra-name{overflow:hidden;text-overflow:ellipsis;max-width:9em}
        .astra-city small{flex:none;font-size:10px}
        .astra-pair time{flex:none;font-size:14px;font-weight:600;font-variant-numeric:tabular-nums}
        @container(max-width:240px){.astra-city{font-size:11px;gap:2px}.astra-pair>div{gap:3px}.astra-pair time{font-size:13px}}
        @container(max-width:215px){.astra-city>span[aria-hidden="true"]{display:none}}
        @container(max-width:180px){.astra-pair{display:none}}
      `),h(Clock),h('div',{className:'astra-new-session'},children))
    }
    const name='sidebar.session.action'
    ctx.slots.inject(name,()=>ctx.slots.register({name,id:'astra-clock',order:0,locale:'astraClock'},Layer))
    const inspect=ctx.get('cordisInspect')
    if(inspect)ctx.effect(()=>inspect.register({manifest:{id:'AstraClock',description:'Sidebar clock checks',methods:[{name:'snapshot',description:'Clock labels and own layout only',inputSchema:{type:'object',properties:{},additionalProperties:false},outputSchema:{description:'Clock and wrapper metrics'}}]},query(method){
      if(method!=='snapshot')throw Error('Unknown method')
      return {build:3,items:[...nodes].map(el=>{
        const pair=el.querySelector('.astra-pair'),row=el.querySelector('.astra-new-session')
        const button=row.querySelector('button,[role="button"]')
        return {cities:[...pair.children].map(c=>c.title),width:el.offsetWidth,clockHeight:pair.offsetHeight,
          button:button && {width:button.offsetWidth,height:button.offsetHeight,hasLabel:!!button.innerText.trim(),clipped:button.scrollWidth>button.clientWidth},
          overflow:el.scrollWidth>el.clientWidth,stacked:pair.getBoundingClientRect().bottom<=row.getBoundingClientRect().top}
      })}
    }}))
  }}
}
