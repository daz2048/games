import Foundation
import Darwin

func fail(_ message: String) -> Never {
    fputs("Game shortcut: \(message)\n", stderr)
    exit(1)
}

func identity(_ url: URL) throws -> (String, String) {
    let attributes = try FileManager.default.attributesOfItem(atPath: url.path)
    guard let device = attributes[.systemNumber], let inode = attributes[.systemFileNumber] else {
        fail("Cannot identify the repository directory.")
    }
    return ("\(device)", "\(inode)")
}

let arguments = CommandLine.arguments
guard arguments.count >= 3 else { fail("Invalid arguments.") }

do {
    if arguments[1] == "create" {
        let directory = URL(fileURLWithPath: arguments[2], isDirectory: true)
        let (device, inode) = try identity(directory)
        let bookmark = try directory.bookmarkData().base64EncodedString()
        print("\(bookmark) \(device) \(inode)")
    } else {
        guard arguments[1] == "run", arguments.count >= 6,
              let bookmark = Data(base64Encoded: arguments[2]) else {
            fail("Invalid shortcut data.")
        }
        var stale = false
        let directory = try URL(resolvingBookmarkData: bookmark, options: [.withoutUI, .withoutMounting],
                                relativeTo: nil, bookmarkDataIsStale: &stale)
        let (device, inode) = try identity(directory)
        guard device == arguments[3], inode == arguments[4] else {
            fail("The original repository could not be verified. Run start-here.sh from the relocated checkout.")
        }
        let relative = arguments[5] == "game" ? "start-here.sh" : "scripts/game-server.sh"
        let executable = directory.appendingPathComponent(relative).path
        guard FileManager.default.isExecutableFile(atPath: executable) else {
            fail("The launcher is missing. Run start-here.sh from the relocated checkout.")
        }
        let forwarded = [executable] + Array(arguments.dropFirst(6))
        let argv = forwarded.map { strdup($0) } + [nil]
        execv(executable, argv)
        fail("Could not run the launcher (errno \(errno)).")
    }
} catch {
    fail("Could not locate the original checkout. Run start-here.sh from its new location. \(error.localizedDescription)")
}
