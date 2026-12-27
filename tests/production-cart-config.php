<?php
declare(strict_types=1);
require __DIR__ . '/../server/Http.php';
require __DIR__ . '/../server/Controllers/ProductionController.php';
use App\Controllers\ProductionController;
use App\HttpException;
function check(bool $value): void {if (!$value) throw new RuntimeException('Cart option check failed');}
$validate=new ReflectionMethod(ProductionController::class,'validateCartCells');
$merge=new ReflectionMethod(ProductionController::class,'mergeJobOptions');
$c=['profile'=>20,'reinf'=>20,'bead'=>40];
check($validate->invoke(null,$c)===$c);
foreach([null,[],['profile'=>81,'reinf'=>20,'bead'=>40],['profile'=>20,'reinf'=>2.5,'bead'=>40],['profile'=>'20','reinf'=>20,'bead'=>40]] as $invalid){
  try {$validate->invoke(null,$invalid);throw new RuntimeException('Invalid cells accepted');} catch(HttpException $e){}
}
$old=['kerf'=>3.2,'pairs'=>true,'trim'=>4];
check($merge->invoke(null,$old,null,$c)===$old+['cart_cells'=>$c]);
check($merge->invoke(null,$old+['cart_cells'=>$c],['trim'=>8],null)===['trim'=>8,'cart_cells'=>$c]);
check($merge->invoke(null,$old+['cart_cells'=>$c],[],null)===['cart_cells'=>$c]);
check($merge->invoke(null,$old,['kerf'=>2.2],$c)===['kerf'=>2.2,'cart_cells'=>$c]);
check($merge->invoke(null,['patterns'=>true]+$old,[],null)===['patterns'=>true]);
check($merge->invoke(null,['patterns'=>true],['trim'=>8],$c)===['trim'=>8,'patterns'=>true,'cart_cells'=>$c]);
echo "Cart configuration validation and merge OK\n";
