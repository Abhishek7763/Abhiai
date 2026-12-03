'use client';
import {Children,isValidElement,useState,memo} from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

function CodePanel({children}){
  const [status,setStatus]=useState('');
  const code=Children.toArray(children).find(isValidElement);
  const lang=code?.props?.className?.match(/language-([\w+.-]+)/)?.[1]||'Code';
  const raw=typeof code?.props?.children==='string'?code.props.children:'';
  async function copy(){
    try{await navigator.clipboard.writeText(raw.replace(/\n$/,''));setStatus('Copied')}
    catch{setStatus('Copy failed')}
  }
  return <section className="code-panel"><header><span>{lang}</span><button type="button" onClick={copy}>{status||'Copy code'}</button></header><pre>{children}</pre></section>
}
const renderers={
  pre:({node,...props})=><CodePanel {...props}/>,
  table:({node,...props})=><div className="table-scroll" tabIndex={0} aria-label="Scrollable data table"><table {...props}/></div>,
  a:({node,href,children})=>href?<a href={href} target="_blank" rel="noopener noreferrer nofollow">{children}</a>:<span>{children}</span>,
  img:({alt})=><span className="blocked-image">[Image: {alt||'external image'}]</span>
};
export default memo(function MessageContent({content}){
  return <div className="formatted-message"><Markdown skipHtml remarkPlugins={[remarkGfm]} components={renderers}>{content}</Markdown></div>
});
