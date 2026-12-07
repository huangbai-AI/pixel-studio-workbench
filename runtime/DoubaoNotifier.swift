// Machine-local UI transport. No network, model invocation, or account access.
// Compile into the machine-local Application Support directory; never distribute the binary.
import AppKit
import ApplicationServices

func finish(_ status: String, _ reason: String, _ extra: [String: Any] = [:]) -> Never {
    var value = extra
    value["status"] = status; value["reason"] = reason
    let data = try! JSONSerialization.data(withJSONObject: value, options: [.sortedKeys])
    print(String(data: data, encoding: .utf8)!); exit(0)
}
func attr(_ element: AXUIElement, _ key: String) -> CFTypeRef? {
    var result: CFTypeRef?
    guard AXUIElementCopyAttributeValue(element, key as CFString, &result) == .success else { return nil }
    return result
}
struct Window {
    let title: String
    let position: CGPoint
    let size: CGSize
}
func doubaoApp() -> NSRunningApplication? {
    NSWorkspace.shared.runningApplications.first { $0.bundleIdentifier == "com.bot.neotix.doubao" }
}
func window(requireFrontmost: Bool = true) -> Window? {
    guard let app = doubaoApp(),
          !requireFrontmost || NSWorkspace.shared.frontmostApplication?.processIdentifier == app.processIdentifier else { return nil }
    let ax = AXUIElementCreateApplication(app.processIdentifier)
    guard let raw = attr(ax, kAXFocusedWindowAttribute) else { return nil }
    let win = raw as! AXUIElement
    guard let title = attr(win, kAXTitleAttribute) as? String,
          let pos = attr(win, kAXPositionAttribute), let size = attr(win, kAXSizeAttribute) else { return nil }
    var point = CGPoint.zero; var dimensions = CGSize.zero
    AXValueGetValue(pos as! AXValue, .cgPoint, &point)
    AXValueGetValue(size as! AXValue, .cgSize, &dimensions)
    return Window(title: title, position: point, size: dimensions)
}
func key(_ code: CGKeyCode, command: Bool = false) {
    for down in [true, false] {
        let event = CGEvent(keyboardEventSource: nil, virtualKey: code, keyDown: down)!
        event.flags = command ? .maskCommand : []
        event.post(tap: .cghidEventTap)
    }
    usleep(120000)
}
func click(_ point: CGPoint) {
    for type in [CGEventType.leftMouseDown, .leftMouseUp] {
        CGEvent(mouseEventSource: nil, mouseType: type, mouseCursorPosition: point,
                mouseButton: .left)?.post(tap: .cghidEventTap)
    }
    usleep(180000)
}
let input = FileHandle.standardInput.readDataToEndOfFile()
guard let request = (try? JSONSerialization.jsonObject(with: input)) as? [String: Any] else {
    finish("waiting", "通知参数无效")
}
guard AXIsProcessTrusted() else { finish("waiting", "需要为本机通知助手开启辅助功能权限") }
guard let original = window(requireFrontmost: false) else { finish("waiting", "请先打开豆包目标对话") }
if request["mode"] as? String == "inspect" {
    let mouse = CGEvent(source: nil)?.location ?? .zero
    finish("ready", "", ["title": original.title, "width": original.size.width, "height": original.size.height,
                         "inputX": mouse.x - original.position.x, "inputY": mouse.y - original.position.y])
}
guard let binding = request["binding"] as? [String: Any],
      let title = binding["title"] as? String,
      let width = binding["width"] as? Double, let height = binding["height"] as? Double,
      let x = binding["inputX"] as? Double, let y = binding["inputY"] as? Double,
      let text = request["text"] as? String,
      text.hasPrefix("【工作台通知】"), text.count <= 220,
      x > 0, x < width, y > 0, y < height else { finish("waiting", "本机通知位置尚未绑定") }
func bound(requireFrontmost: Bool = true) -> Bool {
    guard let current = window(requireFrontmost: requireFrontmost) else { return false }
    return current.title == title && abs(current.size.width - width) < 2 &&
        abs(current.size.height - height) < 2 && current.position == original.position
}
guard bound(requireFrontmost: false) else { finish("waiting", "请回到绑定的豆包对话并恢复窗口大小") }
// Do not take focus while the person is typing or clicking.
let idle = CGEventSource.secondsSinceLastEventType(.hidSystemState, eventType: .keyDown)
let mouseIdle = CGEventSource.secondsSinceLastEventType(.hidSystemState, eventType: .leftMouseDown)
guard min(idle, mouseIdle) > 2 else { finish("waiting", "等待当前输入结束") }
// A workbench action may originate in another browser. Activate only the
// already-bound conversation, after validating title/geometry and user idle.
if !bound() {
    _ = doubaoApp()?.activate(options: [])
    for _ in 0..<10 {
        if bound() { break }
        usleep(100000)
    }
}
guard bound() else { finish("waiting", "请将已绑定的豆包对话切到前台") }
let pasteboard = NSPasteboard.general
let saved = (pasteboard.pasteboardItems ?? []).map { item in
    Dictionary(uniqueKeysWithValues: item.types.compactMap { type -> (NSPasteboard.PasteboardType, Data)? in
        guard let data = item.data(forType: type) else { return nil }; return (type, data)
    })
}
var ownedChange = pasteboard.changeCount
func put(_ text: String) {
    pasteboard.clearContents(); pasteboard.setString(text, forType: .string)
    ownedChange = pasteboard.changeCount
}
func restore() {
    // Preserve a new clipboard copied by the person during delivery.
    guard pasteboard.changeCount == ownedChange else { return }
    pasteboard.clearContents()
    let items = saved.map { values -> NSPasteboardItem in
        let item = NSPasteboardItem()
        for (type, data) in values { item.setData(data, forType: type) }
        return item
    }
    pasteboard.writeObjects(items)
}
func end(_ status: String, _ reason: String) -> Never {
    restore(); finish(status, reason)
}
let sentinel = "studio-empty-" + UUID().uuidString
// Doubao handles clipboard events asynchronously. Wait for a copy change and
// leave the paste payload untouched until the app has had time to consume it.
func selectionText() -> String {
    put(sentinel)
    let initial = pasteboard.changeCount
    key(0, command: true)
    key(8, command: true)
    for _ in 0..<20 {
        if pasteboard.changeCount != initial { break }
        usleep(100000)
    }
    ownedChange = pasteboard.changeCount
    let result = pasteboard.string(forType: .string) ?? ""
    key(124)
    return result
}
click(CGPoint(x: original.position.x + x, y: original.position.y + y))
guard bound() else { end("waiting", "豆包窗口已切换，通知暂缓") }
let draft = selectionText()
guard draft == sentinel || draft.isEmpty else { end("waiting", "豆包输入框有未发送内容，通知暂缓") }
guard bound() else { end("waiting", "豆包窗口已切换，通知暂缓") }
put(text)
key(9, command: true)
usleep(1800000)
guard bound() else { end("uncertain", "通知可能已填入，窗口切换后不自动重试") }
let inserted = selectionText()
guard inserted == text, bound() else { end("uncertain", "通知填入结果未确认，请检查豆包输入框") }
key(36)
usleep(1200000)
guard bound() else { end("uncertain", "发送后窗口已切换，未自动重发") }
let remaining = selectionText()
guard remaining == sentinel || remaining.isEmpty else {
    end("uncertain", "豆包尚未清空通知输入，未确认发送；请检查后再继续")
}
end("sent", "通知已提交到豆包对话")
