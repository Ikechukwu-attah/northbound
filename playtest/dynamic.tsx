import {lazy,Suspense,type ComponentType} from 'react';
// next/dynamic's ssr:false behavior is equivalent to lazy in a client-only app.
export default function dynamic<P extends object>(loader:()=>Promise<{default:ComponentType<P>}>,opts?:{ssr?:boolean;loading?:ComponentType}){
 const Lazy=lazy(loader);const Loading=opts?.loading;
 return function DynamicComponent(props:P){return <Suspense fallback={Loading?<Loading/>:null}><Lazy {...props}/></Suspense>};
}
