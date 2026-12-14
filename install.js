const helpText="Sur Android, ouvre le menu Chrome (les trois points), puis choisis « Ajouter à l’écran d’accueil ».";
let promptEvent=null;

const homeBox=document.querySelector("#v-home .btns");
const profileSection=document.getElementById("v-profile");

function createInstallArea(where){
  const box=document.createElement("div");
  box.className="btns";
  box.style.marginTop=".75rem";

  const button=document.createElement("button");
  button.className="primary";
  button.textContent="Installer ZANMI";

  const help=document.createElement("p");
  help.className="small";
  help.style.display="none";
  help.setAttribute("role","status");

  button.addEventListener("click",async()=>{
    if(!promptEvent){
      help.textContent=helpText;
      help.style.display="block";
      return;
    }
    button.disabled=true;
    promptEvent.prompt();
    await promptEvent.userChoice;
    promptEvent=null;
    button.disabled=false;
  });

  box.append(button,help);
  where.append(box);
  return {button,help};
}

const homeArea=createInstallArea(homeBox);
const profileArea=createInstallArea(profileSection);

function hideInstalledButtons(){
  if(window.matchMedia("(display-mode: standalone)").matches){
    homeArea.button.style.display="none";
    profileArea.button.style.display="none";
  }
}

window.addEventListener("beforeinstallprompt",event=>{
  event.preventDefault();
  promptEvent=event;
});

window.addEventListener("appinstalled",()=>{
  promptEvent=null;
  homeArea.help.style.display="none";
  profileArea.help.style.display="none";
  hideInstalledButtons();
});

if("serviceWorker" in navigator){
  window.addEventListener("load",()=>{
    navigator.serviceWorker.register("./sw.js").catch(()=>{
      homeArea.help.textContent="L’application ne peut pas être mise en cache pour l’instant. Réessaie plus tard.";
    });
  });
}

hideInstalledButtons();
