package wogger

import (
	"regexp"
	"strconv"
	"strings"
)

var goStackLocation = regexp.MustCompile(`^(.+?):(\d+)(?: \+0x[0-9a-f]+)?$`)

// ParseGoStack parses output from runtime/debug.Stack().
func ParseGoStack(stack string) StackTrace {
	rawLines := strings.Split(stack, "\n")
	frames := make([]StackFrame, 0, len(rawLines)/2)

	for i := 0; i < len(rawLines); i++ {
		line := rawLines[i]
		fn := strings.TrimSpace(line)
		if fn == "" || strings.HasPrefix(fn, "goroutine ") {
			continue
		}
		if strings.HasPrefix(line, "\t") {
			continue
		}
		if i+1 >= len(rawLines) {
			break
		}

		loc := strings.TrimSpace(rawLines[i+1])
		loc = strings.TrimPrefix(loc, "\t")
		match := goStackLocation.FindStringSubmatch(loc)
		if match == nil {
			continue
		}

		lineNo, _ := strconv.Atoi(match[2])
		frames = append(frames, StackFrame{
			Function: fn,
			Filename: match[1],
			Lineno:   lineNo,
			InApp:    true,
		})
		i++
	}

	for left, right := 0, len(frames)-1; left < right; left, right = left+1, right-1 {
		frames[left], frames[right] = frames[right], frames[left]
	}

	return StackTrace{Frames: frames}
}
