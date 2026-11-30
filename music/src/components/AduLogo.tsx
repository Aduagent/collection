import '../adu-brand.css';

export default function AduLogo({className='',dock=false,build=false}:{className?:string;dock?:boolean;build?:boolean}){
 return <span className={'adu-logo '+className} data-adu-dock={dock?'':undefined} data-adu-brand-word={build?'':undefined}>adu</span>;
}
