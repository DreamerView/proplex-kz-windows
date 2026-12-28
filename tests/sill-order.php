<?php
namespace App\Calc;
if(PHP_SAPI!=='cli')exit;
ob_start();require __DIR__.'/pvc.php';ob_end_clean();
class SillCatalog extends Catalog {
 public function crystallit($d){return ['name'=>'Crystallit '.$d,'hex'=>'#393e44','pattern'=>'solid','article'=>null];}
}
$cat=new SillCatalog($id,false);$cat->g['thickness']=$cat->g['thickness_mm']=24;
$c['extras']=['sill_depth'=>300,'sill_decor'=>'Антрацит'];
$v=(new Engine($cat))->calculate($c);
if(!str_contains($v['description']['extras'],'стоимость не включена')||$v['geometry']['acc']['sill']!=='#393e44'||!array_filter($v['bom'],fn($r)=>str_contains($r['name'],'Crystallit')&&$r['price']==0&&$r['qty']>0))throw new \Exception('snapshot');
echo "Decor, unpriced BOM and offer OK\n";
