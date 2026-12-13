import {getApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,doc,getDoc,setDoc} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $=id=>document.getElementById(id);
const auth=getAuth(getApp()),db=getFirestore(getApp());
const av=$("pf-av");
let mine=null;

function paint(){
  const own=!$("pf-edit").hidden;
  if(own&&mine){
    av.style.backgroundImage="url("+mine+")";
    av.style.backgroundSize="cover";
    av.style.backgroundPosition="center";
    av.style.color="transparent";
  }else{
    av.style.backgroundImage="";
    av.style.color="";
  }
}
new MutationObserver(paint).observe(av,{childList:true,characterData:true,subtree:true});
new MutationObserver(paint).observe($("pf-edit"),{attributes:true,attributeFilter:["hidden"]});

onAuthStateChanged(auth,async u=>{
  mine=null;
  if(u){
    try{
      const s=await getDoc(doc(db,"users",u.uid));
      if(s.exists())mine=s.data().photo||null;
    }catch(e){}
  }
  paint();
});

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
    mine=data;paint();
    btn.textContent="Photo changée";
  }catch(e){
    btn.textContent="Impossible, réessaie";
  }
  input.value="";
});
