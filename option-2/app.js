let products=[],cart=JSON.parse(localStorage.option2_cart||'{}'),likes=JSON.parse(localStorage.option2_likes||'[]'),current=0,test=false

const main=document.querySelector('main'), path=location.pathname.slice('/gulzara-demo/option-2'.length).replace(/\/$/,"")||"/", slug=x=>x.toLowerCase().replaceAll(' ','-')
const go=url=>location.assign('/gulzara-demo/option-2'+url)
for(const link of navbar.children)if(link.pathname.slice('/gulzara-demo/option-2'.length)===path)link.className='active'
mobile.innerHTML=navbar.innerHTML
function save(){
 localStorage.option2_cart=JSON.stringify(cart);localStorage.option2_likes=JSON.stringify(likes)
 count.textContent=Object.values(cart).reduce((a,b)=>a+b,0)
}
addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
function shop(f='All gifts'){go(f==='All gifts'?'/shop':'/category/'+slug(f))}
function popup(html){panel.innerHTML=html}
async function enquire(e){
 e.preventDefault()
 const form=e.target, status=form.querySelector('small')
 form.querySelector('button').disabled=true
 try{await post('/enquiries',Object.fromEntries(new FormData(form)));form.reset();status.textContent='Demo complete. No message was sent.'}
 catch{status.textContent='Please check your email and message, then try again.'}
 finally{form.querySelector('button').disabled=false}
}
let slides
function home(){
 main.innerHTML=homePage.innerHTML+contactPage.innerHTML
 slides=[
 ['ribbon.png','Good taste.<br><i>Great gifts.</i>','All gifts','Shop all gifts'],
 ['hamper.png','Little treats.<br><i>Big feelings.</i>','Gift Hampers','Shop hampers'],
 ['hero.png','In full<br><i>colour.</i>','Flowers','Shop flowers']
 ]
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 let paused=motion.matches,timer,start
 hero.setAttribute('role','region')
 hero.setAttribute('aria-label','Featured gifts')
 dots.innerHTML='<button aria-label="Previous slide">‹</button>'+slides.map((_,i)=>`<button class=point aria-label="Slide ${i+1}"></button>`).join('')+'<button aria-label="Next slide">›</button><button class=play></button>'
 const play=dots.lastElementChild
 function schedule(){
 clearInterval(timer)
 play.textContent=paused?'▶':'II'
 play.setAttribute('aria-label',paused?'Play slideshow':'Pause slideshow')
 if(!paused&&!document.hidden)timer=setInterval(()=>slide(current+1),8500)
 }
 function move(n){slide(n);schedule()}
 dots.firstElementChild.onclick=()=>move(current-1)
 play.previousElementSibling.onclick=()=>move(current+1)
 play.onclick=()=>{paused=!paused;schedule()}
 dots.querySelectorAll('.point').forEach((el,i)=>el.onclick=()=>move(i))
 hero.ontouchstart=e=>start=e.touches[0]
 hero.ontouchend=e=>{
 const end=e.changedTouches[0],dx=end.clientX-start.clientX
 if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(end.clientY-start.clientY))move(current-Math.sign(dx))
 }
 document.addEventListener('visibilitychange',schedule)
 motion.onchange=()=>{paused=motion.matches;schedule()}
 hero.onfocusin=e=>{if(e.target!==play&&e.target.matches(':focus-visible')){paused=true;schedule()}}
 slide(0)
 schedule()
 cats.innerHTML=products.slice(0,5).map((p,i)=>`<a href="/gulzara-demo/option-2/category/${slug(p[3])}">${photo(i)}${p[3]}</a>`).join('')
}
function slide(n){
 current=(n+slides.length)%slides.length
 const [image,copy,category,cta]=slides[current]
 hero.dataset.slide=current
 headline.innerHTML=copy
 explore.firstChild.nodeValue=cta+' '
 dots.querySelectorAll('.point').forEach((el,i)=>el.setAttribute('aria-current',String(i===current)))
 if(headline.dataset.ready&&!matchMedia('(prefers-reduced-motion: reduce)').matches)headline.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:480})
 headline.dataset.ready='true'
}
const money=n=>'₹'+n.toLocaleString('en-IN'),photo=i=>`<img class=photo src="${i==4?"gifts.png":products[i][2]+".jpg"}" alt="">`,keys=()=>Object.keys(cart),total=()=>keys().reduce((a,i)=>a+products[i][1]*cart[i],0)

Promise.all(['/products.json','/mode'].map(u=>demoFetch(u).then(r=>r.json()))).then(([p,m])=>{
 products=p; test=m.test; save()
 if(path==='/')return home()
 const key=path.split('/').pop()
 document.title=key.replaceAll('-',' ').toUpperCase()+' · Gulzara Studio'
 if(path==='/contact'){main.innerHTML=contactPage.innerHTML;return}
 main.innerHTML='<div id=panel></div>'
 if(path.startsWith('/product/')){
 const i=p.findIndex(x=>slug(x[0])===key)
 return i<0?popup('Gift unavailable'):detail(i)
 }
 if(path==='/bag')return bag()
 if(path==='/checkout')return keys().length?checkout():location.replace('/gulzara-demo/option-2/bag/')
 if(path==='/confirmation'){
 popup('<h2>Order summary</h2><p id=receipt></p><a href="/gulzara-demo/option-2/shop">Continue shopping →</a>')
 receipt.textContent=sessionStorage.option2_receipt||'No recent order.'
 return
 }
 if(path==='/occasions'){
 main.innerHTML='<section><h2>Shop by Occasion</h2><div class=grid style="display:flex;flex-wrap:wrap;justify-content:center">'+[2,0,1].map(i=>`<a style="width:min(320px,100%);font:600 24px Studio" href="/gulzara-demo/option-2/category/${slug(p[i][4])}">${photo(i)}${p[i][4]}</a>`).join('')+'</div></section>'
 return
 }
 main.innerHTML=shopPage.innerHTML
 demoFetch('/ratings').then(r=>r.json()).then(rows=>{
  ratings=new Map(rows.map(r=>[String(r.product),r]))
  render()
 }).catch(()=>{ratings=null;render()})
 filter.innerHTML=[...new Set(['All gifts','Wishlist','Flowers',...p.map(x=>x[3]),...p.map(x=>x[4])])].map(x=>'<option>'+x+'</option>').join('')

 filter.value=[...filter.options].find(x=>slug(x.value)===key)?.value||'All gifts'
 filter.onchange=()=>filter.value==='Wishlist'?go('/wishlist'):shop(filter.value)
 render()
 if(path==='/search')query.focus()
})
let ratings
function ratingLink(id,name){
 if(!ratings)return ''
 const stats=ratings.get(String(id))
 const label=stats?stats.average+' out of 5 from '+stats.count+' reviews':'No reviews yet'
 return `<a class="rating" href="/gulzara-demo/option-2/product/${slug(name)}#reviews" aria-label="${name} — ${label}">${stats?`${stats.average} <span>★</span> (${stats.count})`:'<span>☆</span> No reviews yet'}</a>`
}
function render(){
 localStorage.option2_cart=JSON.stringify(cart);localStorage.option2_likes=JSON.stringify(likes)
 count.textContent=Object.values(cart).reduce((a,b)=>a+b,0)
 const f=filter.value
 title.textContent=path==='/search'?'Search Gifts':f
 results.innerHTML=products.map(([name,price,id,c,o],i)=>{
 if(!(f==='All gifts'||f==='Flowers'&&['Bouquets','Flower Boxes'].includes(c)||f===c||f===o||f==='Wishlist'&&likes.includes(i))||price>=+budget.value||![name,c,o].join(' ').toLowerCase().includes(query.value.toLowerCase()))return ''
 return `<div class=card><button onclick="go('/product/${slug(name)}')">${photo(i)}<h3>${name}</h3><p>${money(price)}</p></button>${ratingLink(id,name)}<button aria-label="Save ${name}" aria-pressed="${likes.includes(i)}" class="fav ${likes.includes(i)?'saved':''}" onclick="toggle(${i})"><img src=heart.svg alt=""></button></div>`
 }).join('')||`<div class=empty><p>${f==='Wishlist'&&!likes.length?'Tap the heart on a gift to save it here.':'No gifts match these filters.'}</p><button onclick="shop()">Browse all gifts</button></div>`
}
function toggle(i){likes=likes.includes(i)?likes.filter(x=>x!==i):likes.concat(i);save();if(document.getElementById("results"))render()}
const descriptions=[
 'A hand-tied mix of peach and blush blooms, wrapped in soft pink paper.',
 'A keepsake hamper with a selection of small treats and a handwritten card.',
 'A vanilla celebration cake finished with fresh strawberries and a delicate floral trim.',
 'A round flower box filled with coral, cream and rose tones.',
 'A trio of keepsakes in rose and burgundy gift boxes.',
 'A romantic bouquet of tightly gathered pink ranunculus.',
 'A simple vanilla cake with swirls of ivory frosting.',
 'Three festive parcels with satin ribbons and a matching card.',
 'A warm arrangement of deep red and russet flowers.',
 'A pastel selection of miniature desserts for a birthday table.'
]
function detail(i){
 const [n,p,id,c,o]=products[i]
 const available=20-(cart[i]||0)
 popup(`<div class=product>${photo(i)}<div><div class=tag>${c}</div><h2>${n}</h2>
 <h3>${money(p)}</h3><p>${descriptions[i]}</p><p>Add a personal note at checkout.</p>
 ${available?`<div class=row>Quantity <button aria-label="Decrease quantity" onclick="adjust(-1,${available},${p})">−</button><output id=units>1</output><button aria-label="Increase quantity" onclick="adjust(1,${available},${p})">+</button></div>
 <button class=cta onclick="change(${i},Number(units.value))">Add to bag · <span id=subtotal>${money(p)}</span></button>`:'<button class=cta onclick="go(&quot;/bag&quot;)">Bag limit reached · View bag</button>'}
 <button onclick="toggle(${i});this.textContent=likes.includes(${i})?'♥ Saved':'♡ Save to wishlist'">${likes.includes(i)?'♥ Saved':'♡ Save to wishlist'}</button></div></div>`)
 reviews(id)
}
function adjust(d,max,price){
 units.value=Math.max(1,Math.min(max,Number(units.value)+d))
 subtotal.textContent=money(price*Number(units.value))
}
function change(i,d){cart[i]=Math.min(20,(cart[i]||0)+d);if(!cart[i])delete cart[i];save();if(path==='/bag')bag();else go('/bag')}
function bag(){
 popup('<h2>Your bag</h2>'+(keys().length?keys().map(i=>`<div class=row><img width=48 src="${i==4?"gifts.png":products[i][2]+".jpg"}">${products[i][0]} · ${money(cart[i]*products[i][1])}<div><button onclick="change(${i},-1)">−</button>${cart[i]}<button onclick="change(${i},1)">+</button></div></div>`).join('')+`<button class=cta onclick="go('/checkout')">Checkout · ${money(total())}</button>`:'Your bag is empty.')+'<button onclick="go(&quot;/shop&quot;)">Continue shopping</button>')
}
function checkout(){
 const tomorrow=new Date(Date.now()+106200000).toISOString().slice(0,10)
 popup(`<h2>Delivery details</h2><p>${test?'Razorpay test':'Demo'} order only. Use fictional details. No charge or delivery.</p><form onsubmit="submitOrder(event)">
 <input required name=name placeholder="Recipient name"><input required name=phone pattern="[6-9][0-9]{9}" placeholder="10-digit Indian mobile number"><textarea required name=address placeholder="Address, city and state"></textarea><input required pattern="[1-9][0-9]{5}" name=pin placeholder="PIN code"><label>Preferred delivery date</label><input required type=date name=date min="${tomorrow}" value="${tomorrow}"><textarea name=note placeholder="Gift note (optional)"></textarea><button class=cta>${test?'Test payment':'Place demo order'} · ${money(total())}</button><p role=alert></p></form><button onclick="go(&quot;/bag&quot;)">Back to bag</button>`)
}
async function post(path,data){
 const r=await demoFetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(!r.ok)throw Error()
 return r.json()
}
async function submitOrder(e){
 e.preventDefault()
 const btn=e.submitter;btn.disabled=true
 try{
 const order=await post('/order',{cart,...Object.fromEntries(new FormData(e.target))})
 function done(){cart={};save();sessionStorage.option2_receipt=(order.key?'Test payment verified':'Demo order simulated')+' · '+order.id+' · No charge or delivery.';go('/confirmation')}
 done()
 }catch{btn.disabled=false;btn.nextElementSibling.textContent='Check your details or try again later.'}
}

async function reviews(id){
 const url='/reviews/'+id
 const box=document.createElement('div')
 box.id='reviews'
 panel.append(box)
 if(location.hash==="#reviews")box.scrollIntoView()
 box.innerHTML=`<h3>Customer reviews</h3><p class=summary role=status>Loading reviews…</p>
 <details><summary>Write a review</summary>
 <form><fieldset><legend>Your rating</legend>
 ${[1,2,3,4,5].map(n=>`<label><input type=radio name=rating value="${n}" required aria-label="${n} stars"><span aria-hidden=true>★</span></label>`).join('')}
 </fieldset>
 <input name=author maxlength=50 required placeholder="Display name" aria-label="Display name">
 <textarea name=body rows=4 required maxlength=1200 placeholder="What did you think of this gift?" aria-label="Review"></textarea>
 <small>Demo reviews are visible only in this browser.</small>
 <button class=cta>Preview review</button></form></details>
 <p class=feedback role=status></p><div class=entries></div>`
 const form=box.querySelector('form'), feedback=box.querySelector('.feedback')
 async function load(){
 const summary=box.querySelector('.summary')
 try{
 const response=await demoFetch(url)
 if(!response.ok)throw Error()
 const {rows,count,average}=await response.json()
 summary.textContent=count?'★ '+average.toFixed(1)+' / 5 · '+count+' review'+(count===1?'':'s')+(count>30?' · Latest 30 shown':''):'Be the first to review this gift.'
 box.querySelector('.entries').replaceChildren(...rows.map(r=>{
 const article=document.createElement('article')
 article.innerHTML='<strong></strong><b></b><time></time><p></p>'
 article.children[0].textContent=r.author
 article.children[1].textContent='★'.repeat(r.rating)+'☆'.repeat(5-r.rating)
 article.children[2].textContent=new Date(r.created.replace(' ','T')+'Z').toLocaleDateString('en-IN',{dateStyle:'medium'})
 article.children[3].textContent=r.body
 return article
 }))
 }catch{summary.textContent='Unable to load reviews. Refresh to try again.'}
 }
 form.onsubmit=async e=>{
 e.preventDefault()
 const data=Object.fromEntries(new FormData(form))
 if(!data.author.trim()||!data.body.trim()){feedback.textContent='Please enter a name and review.';return}
 const button=form.querySelector('button')
 button.disabled=true
 try{
 await post(url,{...data,rating:Number(data.rating)})
 form.reset()
 box.querySelector('details').open=false
 feedback.textContent='Thank you. Your review is visible on this device.'
 await load()
 }catch{feedback.textContent='Could not publish your review. Please try again.'}
 finally{button.disabled=false}
 }
 await load()
}

async function demoFetch(url,options){
 const ok=data=>Response.json(data)
 if(url==='/products.json')return fetch("products.json")
 if(url==='/mode')return ok({test:false})
 if(url==='/order')return ok({id:'DEMO-'+Date.now()})
 if(url==='/enquiries')return ok({ok:true})
 const records=JSON.parse(localStorage.option2_demoReviews||'{}')
 const stats=rows=>({count:rows.length,average:rows.length?Math.round(rows.reduce((a,r)=>a+r.rating,0)*10/rows.length)/10:null})
 if(url==='/ratings')return ok(Object.entries(records).map(([product,rows])=>({product,...stats(rows)})))
 const id=url.split('/').pop()
 const rows=records[id]||[]
 if(options){
 rows.unshift({...JSON.parse(options.body),created:new Date().toISOString().slice(0,19)})
 records[id]=rows
 localStorage.option2_demoReviews=JSON.stringify(records)
 }
 return ok({...stats(rows),rows})
}
