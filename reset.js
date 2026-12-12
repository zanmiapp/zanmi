import {getApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,sendPasswordResetEmail} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const auth=getAuth(getApp());
auth.languageCode="fr";
const $=id=>document.getElementById(id);
const box=document.querySelector("#v-login .btns");
const note=document.createElement("p");
note.className="err okm";
note.setAttribute("role","status");
$("e-login").after(note);

const b=document.createElement("button");
b.className="link";
b.textContent="Mot de passe oublié ?";
box.insertBefore(b,box.children[1]);

b.addEventListener("click",async()=>{
  const mail=$("l-mail").value.trim(),e=$("e-login");
  e.style.display="none";note.style.display="none";
  if(!mail){
    e.textContent="Écris ton e-mail dans la case, puis appuie sur « Mot de passe oublié ? ».";
    e.style.display="block";return;
  }
  try{
    await sendPasswordResetEmail(auth,mail);
    note.textContent="Si cet e-mail a un compte, un message vient d’être envoyé. Regarde aussi dans tes spams.";
    note.style.display="block";
  }catch(x){
    e.textContent=x.code==="auth/invalid-email"
      ?"Cet e-mail n’est pas valide. Exemple : nom@gmail.com."
      :"Impossible d’envoyer pour l’instant. Vérifie ta connexion et réessaie.";
    e.style.display="block";
  }
});
