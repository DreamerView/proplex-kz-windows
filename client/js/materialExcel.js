// Standalone XLSX for an edited, unsaved shopping list. No prices or photos
// are sent to a server. Inline text keeps article codes literal.
const enc=new TextEncoder();
const escapeXml=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const ns='http://schemas.openxmlformats.org/';
const sheetNS=ns+'spreadsheetml/2006/main', relNS=ns+'officeDocument/2006/relationships';
const rels=items=>'<Relationships xmlns="'+ns+'package/2006/relationships">'+items.map(([kind,path],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+relNS+'/'+kind+'" Target="'+path+'"/>').join('')+'</Relationships>';
const crcTable=Array.from({length:256},(_,v)=>{
  for(let j=0;j<8;j++)v=(v>>>1)^((v&1)?0xedb88320:0);
  return v;
});
function zip(files){
  // ZIP store mode, ASCII package paths. PNGs are already compressed.
  const local=[],central=[];
  let pos=0,size=0;
  function header(...values){
    const bytes=[];
    for(const [n,len] of values)for(let i=0;i<len;i++)bytes.push(n>>>(8*i)&255);
    return Uint8Array.from(bytes);
  }
  for(const [key,data] of files){
    const name=enc.encode(key),body=typeof data==='string'?enc.encode(data):data;
    let crc=-1;
    for(const b of body)crc=crcTable[(crc^b)&255]^(crc>>>8);
    const common=header([20,2],[0,4],[0,2],[33,2],[~crc,4],[body.length,4],[body.length,4],[name.length,2],[0,2]);
    local.push(header([0x04034b50,4]),common,name,body);
    central.push(header([0x02014b50,4],[20,2]),common,header([0,4],[0,2],[0,4],[pos,4]),name);
    pos+=30+name.length+body.length;size+=46+name.length;
  }
  return new Blob([...local,...central,header([0x06054b50,4],[0,4],[files.size,2],[files.size,2],[size,4],[pos,4],[0,2])],
    {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
async function thumb(src){
  const img=new Image();img.src=src;await img.decode();
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d'),scale=126/Math.max(img.width,img.height);
  const w=img.width*scale,h=img.height*scale;
  g.fillStyle='white';g.fillRect(0,0,128,128);g.drawImage(img,(128-w)/2,(128-h)/2,w,h);
  const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
  return new Uint8Array(await blob.arrayBuffer());
}
const styles=`<styleSheet xmlns="${sheetNS}">
<fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF235477"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border/><border>${['left','right','top','bottom'].map(x=>'<'+x+' style="thin"><color rgb="FFD7E0E7"/></'+x+'>').join('')}</border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="3">${[0,1,2].map(i=>'<xf numFmtId="'+(i===2?4:0)+'" fontId="'+(i===1?1:0)+'" fillId="'+(i===1?2:0)+'" borderId="1" xfId="0" applyAlignment="1" applyNumberFormat="1"><alignment vertical="center" wrapText="1"/></xf>').join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
function anchor(row,id){
  return `<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>47625</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>19050</xdr:rowOff></xdr:from><xdr:ext cx="304800" cy="304800"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${id}" name="Фото ${id}"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${id}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
}
const col=i=>String.fromCharCode(65+i);
function row(n,values,height,heading=false){
  return '<row r="'+n+'" ht="'+height+'" customHeight="1">'+values.map((v,i)=>{
    const num=typeof v==='number' && Number.isFinite(v);
    return '<c r="'+col(i)+n+'" s="'+(heading?1:num&&i>=values.length-2&&values.length>=6?2:0)+'" '+(num?'><v>'+v+'</v>':'t="inlineStr"><is><t>'+escapeXml(v)+'</t></is>')+'</c>';
  }).join('')+'</row>';
}
export async function workbook(sheets,label,priced,pics){
  const files=new Map(),put=(name,data)=>files.set(name,data),media=new Map(),links=[],tabs=[],overrides=[];
  const type=(path,kind)=>overrides.push('<Override PartName="/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.'+kind+'+xml"/>');
  put('_rels/.rels',rels([['officeDocument','xl/workbook.xml']]));
  type('xl/workbook.xml','spreadsheetml.sheet.main');type('xl/styles.xml','spreadsheetml.styles');
  put('xl/styles.xml',styles);
  let missing=0;
  for(const [index,doc] of sheets.entries()){
    const k=index+1,images=[],anchors=[],sheet='sheet'+k+'.xml',drawing='drawing'+k+'.xml';
    const columns=[...(pics?['Фото']:[]),'Артикул','Материал','Заказ','Ед.',...(priced?['Цена, ₸','Сумма, ₸']:[])];
    const widths=[...(pics?[6]:[]),21,46,12,8,...(priced?[14,16]:[])];
    const end=col(columns.length-1),name=doc.title.slice(0,31);
    tabs.push('<sheet name="'+escapeXml(name)+'" sheetId="'+k+'" r:id="rId'+k+'"/>');
    links.push(['worksheet','worksheets/'+sheet]);
    const rows=[row(1,[name+' · '+label],24,true),row(2,columns,19,true)];
    let sum=0,complete=true;
    for(const [j,r] of doc.lines.entries()){
      let image=false;
      if(pics&&r.src){
        if(!media.has(r.src)){
          const file='pic'+(media.size+1)+'.png';
          try{put('xl/media/'+file,await thumb(r.src));media.set(r.src,file);}
          catch{media.set(r.src,null);missing++;}
        }
        const file=media.get(r.src);
        if(file){image=true;images.push(['image','../media/'+file]);anchors.push(anchor(j+2,images.length));}
      }
      const values=[...(pics?[image?'':'—']:[]),String(r.sku||'—'),r.name,r.qty,r.unit];
      if(priced){
        if(r.price>0){values.push(r.price,r.sum);sum+=r.sum;}
        else{values.push('Нет цены','—');complete=false;}
      }
      const height=Math.max(image?28:17,14*Math.ceil(String(r.name).length/37),14*Math.ceil(String(r.sku).length/17));
      rows.push(row(j+3,values,Math.min(400,height)));
    }
    const last=rows.length;
    if(priced)rows.push(row(last+1,['Итого',...Array(columns.length-2).fill(''),complete?Math.round(sum*100)/100:'Есть позиции без цены'],complete?20:34,true));
    if(images.length){
      put('xl/worksheets/_rels/'+sheet+'.rels',rels([['drawing','../drawings/'+drawing]]));
      put('xl/drawings/_rels/'+drawing+'.rels',rels(images));
      type('xl/drawings/'+drawing,'drawing');
      put('xl/drawings/'+drawing,`<xdr:wsDr xmlns:xdr="${ns}drawingml/2006/spreadsheetDrawing" xmlns:a="${ns}drawingml/2006/main" xmlns:r="${relNS}">${anchors.join('')}</xdr:wsDr>`);
    }
    type('xl/worksheets/'+sheet,'spreadsheetml.worksheet');
    put('xl/worksheets/'+sheet,`<worksheet xmlns="${sheetNS}" xmlns:r="${relNS}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
    <cols>${widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')}</cols>
    <sheetData>${rows.join('')}</sheetData><autoFilter ref="A2:${end}${last}"/><mergeCells count="1"><mergeCell ref="A1:${end}1"/></mergeCells>
    <pageMargins left="0.25" right="0.25" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" fitToWidth="1" fitToHeight="0"/>${images.length?'<drawing r:id="rId1"/>':''}</worksheet>`);
  }
  put('xl/workbook.xml',`<workbook xmlns="${sheetNS}" xmlns:r="${relNS}"><sheets>${tabs.join('')}</sheets></workbook>`);
  put('xl/_rels/workbook.xml.rels',rels([...links,['styles','styles.xml']]));
  put('[Content_Types].xml',`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${overrides.join('')}</Types>`);
  return {file:zip(files),missing};
}
