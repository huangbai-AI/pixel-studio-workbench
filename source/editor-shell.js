// Artwork only: existing review controls, handlers and saved data remain native.
(()=>{
 const art=ASSETS['editor-console-background'];
 if(art)$('desk').style.setProperty('--editor-console-art',`url("${art}")`);
})();
