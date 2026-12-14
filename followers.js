import {getApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,collection,doc,getCountFromServer,onSnapshot,runTransaction,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $=id=>document.getElementById(id);
const auth=getAuth(getApp()),db=getFirestore(getApp());
const countCache=new Map();
let relationUnsub=null, profileUid=null, busy=false;

function badge(){
  const b=document.createElement("span");
  b.className="follow-badge";
  b.textContent="100";
  b.title="Plus de 100 abonnés";
  b.setAttribute("aria-label","Plus de 100 abonnés");
  return b;
}

async function counts(uid){
  if(countCache.has(uid))return countCache.get(uid);
  const p=Promise.all([
    getCountFromServer(collection(db,"followers",uid,"users")),
    getCountFromServer(collection(db,"following",uid,"users"))
  ]).then(([followers,following])=>{
    const result={followers:followers.data().count,following:following.data().count};
    countCache.set(uid,result);
    return result;
  }).catch(()=>({followers:0,following:0}));
  countCache.set(uid,p);
  return p;
}

function label(n,singular,plural){
  return n+" "+(n<=1?singular:plural);
}

async function refreshProfile(uid){
  if(!uid)return;
  const c=await counts(uid);
  if(profileUid!==uid)return;
  $("pf-count").textContent=label(c.followers,"abonné","abonnés")+" · "+label(c.following,"abonnement","abonnements");
  if(c.followers>=100&&!$("pf-name").querySelector(".follow-badge")){
    $("pf-name").append(badge());
  }else if(c.followers<100){
    $("pf-name").querySelectorAll(".follow-badge").forEach(b=>b.remove());
  }
}

function clearRelation(){
  if(relationUnsub){relationUnsub();relationUnsub=null}
}

async function toggleFollow(){
  const u=auth.currentUser,target=profileUid;
  if(!u||!target||busy||u.uid===target)return;
  busy=true;$("pf-follow").disabled=true;
  const followingDoc=doc(db,"following",u.uid,"users",target);
  const followerDoc=doc(db,"followers",target,"users",u.uid);
  try{
    await runTransaction(db,async tx=>{
      const following=await tx.get(followingDoc);
      if(following.exists()){
        tx.delete(followingDoc);
        tx.delete(followerDoc);
      }else{
        tx.set(followingDoc,{uid:target,name:$("pf-name").textContent.replace(/100$/,"").trim(),at:serverTimestamp()});
        tx.set(followerDoc,{uid:u.uid,name:u.displayName||"Ami",at:serverTimestamp()});
      }
    });
    countCache.delete(target);countCache.delete(u.uid);
    document.querySelectorAll("button.nm[data-follow-decorated]").forEach(b=>{
      if(b.dataset.uid===target)b.removeAttribute("data-follow-decorated");
    });
    await refreshProfile(target);
    await decorateNames();
  }catch(e){
    $("pf-follow").textContent="Erreur, réessaie";
  }finally{
    busy=false;$("pf-follow").disabled=false;
  }
}

$("pf-follow").addEventListener("click",toggleFollow);

async function loadProfile(){
  const uid=$("pf-av").dataset.uid;
  if(!uid||uid===profileUid)return;
  profileUid=uid;
  clearRelation();
  const u=auth.currentUser;
  $("pf-count").textContent="Chargement…";
  $("pf-follow").hidden=!u||u.uid===uid;
  if(u&&u.uid!==uid){
    relationUnsub=onSnapshot(doc(db,"following",u.uid,"users",uid),async s=>{
      $("pf-follow").textContent=s.exists()?"Ne plus suivre":"Suivre";
      countCache.delete(uid);await refreshProfile(uid);
    },()=>{$("pf-follow").textContent="Suivre"});
  }
  await refreshProfile(uid);
}

async function decorateNames(){
  const buttons=document.querySelectorAll("button.nm[data-uid]:not([data-follow-decorated])");
  for(const b of buttons){
    b.dataset.followDecorated="1";
    const uid=b.dataset.uid;
    const c=await counts(uid);
    if(c.followers>=100&&b.isConnected&&!b.querySelector(".follow-badge"))b.append(badge());
    else if(c.followers<100)b.querySelectorAll(".follow-badge").forEach(x=>x.remove());
  }
}

new MutationObserver(()=>{
  loadProfile();
  decorateNames();
}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["data-uid","hidden"]});

onAuthStateChanged(auth,()=>{
  clearRelation();
  profileUid=null;
  loadProfile();
});

decorateNames();
