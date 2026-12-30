// 仓库路径可包含中文和空格。命令行路径须先转成文件 URL 再与模块地址比较。
import {pathToFileURL} from 'node:url';
export const direct=url=>!!process.argv[1]&&pathToFileURL(process.argv[1]).href===url;
