import {getApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,doc,getDoc,setDoc} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $=id=>document.getElementById(id);
const auth=getAuth(getApp()),db=getFirestore(getApp());
const av=$("pf-av");
const cache=new Map();

function getPhoto(uid){
  if(!cache.has(uid)){
    cache.set(uid,getDoc(doc(db,"users",uid))
      .then(s=>s.exists()?(s.data().photo||""):"")
      .catch(()=>""));
  }
  return cache.get(uid);
}

function makeImg(src){
  const i=document.createElement("img");
  i.src=src;i.alt="";
  i.style.cssText="width:1.8rem;height:1.8rem;border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:.5rem";
  return i;
}

async function paintProfile(){
  const uid=av.dataset.uid;
  if(!uid)return;
  const p=await getPhoto(uid);
  if(av.dataset.uid!==uid)return;
  if(p){
    av.style.backgroundImage="url("+p+")";
    av.style.backgroundSize="cover";
    av.style.backgroundPosition="center";
    av.style.color="transparent";
  }else{
    av.style.backgroundImage="";
    av.style.color="";
  }
}

function decorate(){
  document.querySelectorAll("button.nm[data-uid]:not([data-ph])").forEach(async b=>{
    b.dataset.ph="1";
    const p=await getPhoto(b.dataset.uid);
    if(p&&b.isConnected)b.prepend(makeImg(p));
  });
  paintProfile();
}

new MutationObserver(decorate).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["data-uid"]});

const input=document.createElement("input");
input.type="file";input.accept="image/*";input.style.display="none";
const btn=document.createElement("button");
btn.className="link";btn.textContent="Changer ma photo";
$("pf-edit").prepend(btn,input);
btn.addEventListener("click",()=>input.click());

input.addEventListener("change",async()=>{
  const f=input.files[0],u=auth.currentUser;
  if(!f||!u)return;
  btn.textContent="Envoi en cours…";
  try{
    const bmp=await createImageBitmap(f);
    const c=document.createElement("canvas");
    c.width=160;c.height=160;
    const s=Math.min(bmp.width,bmp.height);
    c.getContext("2d").drawImage(bmp,(bmp.width-s)/2,(bmp.height-s)/2,s,s,0,0,160,160);
    const data=c.toDataURL("image/jpeg",0.7);
    const cur=await getDoc(doc(db,"users",u.uid));
    const bio=cur.exists()?(cur.data().bio||""):"";
    await setDoc(doc(db,"users",u.uid),{name:u.displayName||"Ami",bio:bio,photo:data},{merge:true});
    cache.set(u.uid,Promise.resolve(data));
    btn.textContent="Photo changée";
    document.querySelectorAll("button.nm[data-uid]").forEach(b=>{
      if(b.dataset.uid===u.uid){
        const old=b.querySelector("img");
        if(old)old.remove();
        b.prepend(makeImg(data));
      }
    });
    paintProfile();
  }catch(e){
    btn.textContent="Impossible, réessaie";
  }
  input.value="";
});

decorate();
