const parkPublicKey = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEApLb9Z2Virwfk10BjGv7mg6dKmaWg4ULGztoIwq+3jCO65GH4d9xl8/9avxabacPb1DIOc0ny6AFwe8N/EkirDrV2+fJtbJYtDqaScJZCCdODnkocekBGKNulHrwYMkmEJmdgTaabQ04HwfYu6LmY0cwJqfVBijdhIsUcTmUPq4DDRsqxkL7b3ZV+yV9LHBJP62hLIpeXlc+lZiU9AxUbfFvkQNE5gNc+sJgHpQMV70dyxQqJneeZ4Xog2ol8Yi5ual7BGUXLqTUBm/JxdNmpN7obrXnuYcpnAgCGBf/WcdWUVhNAQ71rIjgKI2xCo3jbG77NUzJ/ZA25hdXXuxb3kwIDAQAB';
async function encryptForPark(text) {
  const key = await crypto.subtle.importKey('spki', Uint8Array.from(atob(parkPublicKey), c=>c.charCodeAt(0)),
    {name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt']);
  const bytes = await crypto.subtle.encrypt({name:'RSA-OAEP',label:new TextEncoder().encode('park-observations')},key,new TextEncoder().encode(text));
  return 'VWS1:'+btoa(String.fromCharCode(...new Uint8Array(bytes)));
}
const field=document.querySelector('#token'), statusLine=document.querySelector('#status');
document.querySelector('#make').onclick=async()=>{
  if(!/^github_pat_[a-zA-Z0-9_]+$/.test(field.value.trim())){statusLine.textContent='Paste the fine-grained token from GitHub first.';return;}
  try{
    const payload=await encryptForPark(field.value.trim());
    const qr=qrcode(0,'M');qr.addData(payload);qr.make();
    const canvas=document.querySelector('canvas'), n=qr.getModuleCount(), size=8;
    canvas.width=canvas.height=(n+8)*size;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#000';
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*size,(y+4)*size,size,size);
    field.value='';document.querySelector('#entry').hidden=true;canvas.hidden=false;
    statusLine.textContent='Take a photo of this QR code and attach it to our chat.';
  }catch{statusLine.textContent='Encryption failed. Reopen the link in Edge or Chrome and try again.';}
};
