// Render the real shared bar against changing top routes, including a sheet above Home.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
function bar() {
  let pathname = "/home";
  const exports = {};
  const jsx = (type,props) => ({type,props});
  const animation = {useSharedValue: value=>({value})};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(`${__dirname}/../components/Home/HomeBottomNavigation.tsx`,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{
    exports, require(name) {
      if(name==="react") return {useRef:value=>({current:value}),useCallback:callback=>callback};
      if(name==="react/jsx-runtime") return {jsx,jsxs:jsx};
      if(name==="expo-router") return {usePathname:()=>pathname,useRouter:()=>({navigate:()=>{}}),useFocusEffect:()=>{}};
      if(name==="react-native") return {View:"View",Text:"Text",useWindowDimensions:()=>({width:360})};
      if(name==="react-native-safe-area-context") return {useSafeAreaInsets:()=>({bottom:0})};
      return {default:name,...animation};
    }
  });
  return route=>{pathname=route;return exports.HomeBottomNavigation({onAddExpense:()=>{},onHome:()=>{}});};
}
function find(tree,predicate) {
  if(!tree || typeof tree!=="object") return;
  if(Array.isArray(tree)) return tree.map(node=>find(node,predicate)).find(Boolean);
  return predicate(tree)?tree:find(tree.props?.children,predicate);
}
test("only the Home and Assistant routes select their own tabs; overview/forms/sheets stay neutral",()=>{
  const render=bar();
  for(const route of ["/home","/income","/expense","/settings","/add-transaction","/edit-expense","/assistant","/add-transaction","/home"]) {
    const tree=render(route);
    for(const [label,path,icon] of [["Home","/home","bottom-nav-home.svg"],["Assistant","/assistant","bottom-nav-assistant.svg"]]) {
      const tab=find(tree,node=>node.props?.accessibilityLabel===label);
      assert.equal(tab.props.accessibilityState.selected,route===path,`${route}: ${label}`);
      const rendered=tab.props.children({pressed:false});
      assert.equal(find(rendered,node=>String(node.type).endsWith(icon)).props.color,route===path?"#00A46B":"#545454");
    }
  }
});
