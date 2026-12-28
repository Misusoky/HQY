// 仅供下列离线单测使用。每份场景回包由测试提供。误用真实网络时立即报错。
const blocked=()=>{throw Error('对白离线回归不允许请求网络')};
globalThis.fetch=blocked;
require('node:net').Socket.prototype.connect=blocked;
require('node:dgram').Socket.prototype.send=blocked;
