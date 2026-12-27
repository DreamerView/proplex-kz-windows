import {snapshot} from '../kitMotion.js';
import {mountKit} from '../kitPlayer.js';

export default {
 name:'KitMotion',
 props:{geo:Object,sys:Object,c:Object,cuts:Array,cell:Object,facade:Boolean,door:Boolean,pending:Boolean},
 emits:['close'],
 template:`<teleport to="body"><div role="region" aria-label="WinProplex Kit" ref="host"
 style="position:fixed;left:12px;bottom:12px;z-index:1050;width:min(650px,calc(100vw - 24px),calc((100dvh - 165px) * 1.77));min-width:min(295px,calc(100vw - 24px));max-height:94dvh;overflow:auto"
 @keydown.stop></div></teleport>`,
 computed:{
  state(){return this.pending?null:JSON.stringify(snapshot(this.$props))}
 },
 mounted(){
  const instance=mountKit(this.$refs.host,()=>this.$emit('close'));
  this.unsubscribe=this.$watch('state',v=>instance.update(v?JSON.parse(v):null),{immediate:true});
  this.cleanup=instance.destroy;
 },
 beforeUnmount(){this.unsubscribe?.();this.cleanup?.()}
};
