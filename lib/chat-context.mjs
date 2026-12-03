import {messageImages,MAX_IMAGES,MAX_IMAGE_DATA} from './attachments.mjs';
export function recentContext(messages,{includeImages=true,maxMessages=30,maxText=48000}={}){
  const result=[];let size=0,count=0,bytes=0;
  for(let i=messages.length-1;i>=0&&result.length<Math.min(30,maxMessages);i--){
    const m=messages[i];if(typeof m.content!=='string')break;
    const content=m.content.slice(0,12000);if(size+content.length>Math.min(48000,maxText))break;
    const images=[];
    if(includeImages&&m.role==='user'){
      for(const image of messageImages(m)){
        if(count>=MAX_IMAGES||typeof image?.data!=='string'||bytes+image.data.length>MAX_IMAGE_DATA)continue;
        images.push({mime:image.mime,data:image.data});count++;bytes+=image.data.length;
      }
    }
    result.unshift({role:m.role,content,...(images.length?{images}:{})});size+=content.length;
  }
  while(result[0]?.role==='assistant')result.shift();
  return result;
}
